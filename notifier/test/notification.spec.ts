import {
  Notification,
  DeliveryStatus,
} from '../src/domain/entities/notification.entity';
import { ChannelType } from '../src/domain/value-objects/channel.vo';
import { Recipient } from '../src/domain/value-objects/recipient.vo';
import { NotificationContent } from '../src/domain/value-objects/notification-content.vo';
import {
  ChannelRegistry,
  DeliveryReceipt,
  NotificationChannel,
} from '../src/domain/ports/notification-channel.port';
import {
  NotificationDispatcher,
  NotificationRepository,
} from '../src/domain/ports/notification.ports';
import { SendNotificationUseCase } from '../src/application/use-cases/send-notification.use-case';
import { ProcessDeliveryUseCase } from '../src/application/use-cases/process-delivery.use-case';

// --- Test doubles ---
class FakeRepo implements NotificationRepository {
  store = new Map<string, Notification>();
  async save(n: Notification) {
    this.store.set(n.id, n);
  }
  async saveMany(ns: Notification[]) {
    ns.forEach((n) => this.store.set(n.id, n));
  }
  async findById(id: string) {
    return this.store.get(id) ?? null;
  }
}

class FakeDispatcher implements NotificationDispatcher {
  dispatched: { notificationId: string; channel: ChannelType }[] = [];
  async dispatch(notificationId: string, channel: ChannelType) {
    this.dispatched.push({ notificationId, channel });
  }
  async dispatchBatch(items: { notificationId: string; channel: ChannelType }[]) {
    this.dispatched.push(...items);
  }
}

function fakeChannel(
  type: ChannelType,
  opts: {
    validate?: (c: NotificationContent) => void;
    send?: () => Promise<DeliveryReceipt>;
  } = {},
): NotificationChannel {
  return {
    type,
    supports: (r) => r.channel === type,
    validate: opts.validate ?? (() => undefined),
    send: opts.send ?? (async () => ({ providerMessageId: 'p1' })),
  };
}

function registryOf(...channels: NotificationChannel[]): ChannelRegistry {
  const map = new Map(channels.map((c) => [c.type, c]));
  return {
    resolve: (t) => {
      const c = map.get(t);
      if (!c) throw new Error(`Channel not configured: ${t}`);
      return c;
    },
    available: () => [...map.keys()],
  };
}

describe('Recipient (Value Object) — formato por canal', () => {
  it('email é normalizado e validado', () => {
    expect(Recipient.create(ChannelType.EMAIL, ' A@B.com ').address).toBe(
      'a@b.com',
    );
  });
  it('SMS exige E.164', () => {
    expect(Recipient.create(ChannelType.SMS, '+5586999999999').address).toBe(
      '+5586999999999',
    );
    expect(() => Recipient.create(ChannelType.SMS, '8699999')).toThrow();
  });
  it('PUSH aceita token opaco', () => {
    expect(Recipient.create(ChannelType.PUSH, 'token-abc').channel).toBe(
      ChannelType.PUSH,
    );
  });
});

describe('Notification (Aggregate) — 1 canal', () => {
  const make = (channel = ChannelType.EMAIL) =>
    Notification.create({
      campaignId: 'c1',
      recipient: Recipient.create(channel, channel === ChannelType.EMAIL ? 'a@b.com' : '+5586999999999'),
      content: NotificationContent.create('Body', 'Subj'),
    });

  it('canal deriva do destinatário', () => {
    expect(make(ChannelType.SMS).channel).toBe(ChannelType.SMS);
  });
  it('começa PENDING e emite NotificationQueued', () => {
    const n = make();
    expect(n.status).toBe(DeliveryStatus.PENDING);
    expect(n.pullEvents()).toHaveLength(1);
  });
  it('falha até MAX_ATTEMPTS vira FAILED', () => {
    const n = make();
    n.markAsFailed('x');
    n.markAsFailed('x');
    n.markAsFailed('x');
    expect(n.status).toBe(DeliveryStatus.FAILED);
    expect(n.canRetry()).toBe(false);
  });
  it('markAsDelivered é idempotente', () => {
    const n = make();
    n.markAsDelivered('p1');
    n.markAsDelivered('p2');
    expect(n.status).toBe(DeliveryStatus.DELIVERED);
  });
});

describe('SendNotificationUseCase', () => {
  it('valida conteúdo via capability e enfileira válidos', async () => {
    const repo = new FakeRepo();
    const disp = new FakeDispatcher();
    const reg = registryOf(fakeChannel(ChannelType.EMAIL));
    const uc = new SendNotificationUseCase(reg, repo, disp);

    const out = await uc.execute({
      campaignId: 'c1',
      channel: ChannelType.EMAIL,
      subject: 'S',
      body: 'B',
      recipients: ['ok@x.com', 'bad', 'two@y.com'],
    });

    expect(out.queued).toBe(2);
    expect(out.rejected).toHaveLength(1);
    expect(disp.dispatched.every((d) => d.channel === ChannelType.EMAIL)).toBe(
      true,
    );
  });

  it('capability bloqueia conteúdo inválido do canal (SMS > 160)', async () => {
    const reg = registryOf(
      fakeChannel(ChannelType.SMS, {
        validate: (c) => {
          if (c.body.length > 160) throw new Error('SMS too long');
        },
      }),
    );
    const uc = new SendNotificationUseCase(reg, new FakeRepo(), new FakeDispatcher());
    await expect(
      uc.execute({
        campaignId: 'c1',
        channel: ChannelType.SMS,
        body: 'x'.repeat(161),
        recipients: ['+5586999999999'],
      }),
    ).rejects.toThrow('SMS too long');
  });

  it('canal não configurado lança', async () => {
    const reg = registryOf(fakeChannel(ChannelType.EMAIL));
    const uc = new SendNotificationUseCase(reg, new FakeRepo(), new FakeDispatcher());
    await expect(
      uc.execute({
        campaignId: 'c1',
        channel: ChannelType.WHATSAPP,
        body: 'B',
        recipients: ['+5586999999999'],
      }),
    ).rejects.toThrow('Channel not configured');
  });
});

describe('ProcessDeliveryUseCase', () => {
  const buildNotification = () =>
    Notification.create({
      campaignId: 'c1',
      recipient: Recipient.create(ChannelType.EMAIL, 'a@b.com'),
      content: NotificationContent.create('B', 'S'),
    });

  it('entrega com sucesso => DELIVERED', async () => {
    const repo = new FakeRepo();
    const n = buildNotification();
    await repo.save(n);
    const reg = registryOf(fakeChannel(ChannelType.EMAIL));
    await new ProcessDeliveryUseCase(reg, repo).execute({ notificationId: n.id });
    expect((await repo.findById(n.id))!.status).toBe(DeliveryStatus.DELIVERED);
  });

  it('falha retryável é relançada', async () => {
    const repo = new FakeRepo();
    const n = buildNotification();
    await repo.save(n);
    const reg = registryOf(
      fakeChannel(ChannelType.EMAIL, {
        send: async () => {
          throw new Error('boom');
        },
      }),
    );
    await expect(
      new ProcessDeliveryUseCase(reg, repo).execute({ notificationId: n.id }),
    ).rejects.toThrow('boom');
    expect((await repo.findById(n.id))!.attempts).toBe(1);
  });
});
