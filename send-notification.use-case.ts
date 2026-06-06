import { Inject, Injectable } from '@nestjs/common';
import { Notification } from '../../domain/entities/notification.entity';
import { Recipient } from '../../domain/value-objects/recipient.vo';
import { NotificationContent } from '../../domain/value-objects/notification-content.vo';
import {
  CHANNEL_REGISTRY,
  ChannelRegistry,
} from '../../domain/ports/notification-channel.port';
import {
  NOTIFICATION_DISPATCHER,
  NOTIFICATION_REPOSITORY,
  NotificationDispatcher,
  NotificationRepository,
} from '../../domain/ports/notification.ports';
import {
  SendNotificationInput,
  SendNotificationOutput,
} from '../dtos/notification.dto';

/**
 * Use Case (Primary Port). Fluxo:
 *  1. resolve o canal no registry (Strategy)
 *  2. valida o conteúdo via capability do canal (regras específicas do canal)
 *  3. monta os destinatários (Value Objects validam formato)
 *  4. persiste e roteia para a fila do canal (fan-out por SNS attribute)
 * Não conhece HTTP, SNS, nem qual provider concreto está atrás do canal.
 */
@Injectable()
export class SendNotificationUseCase {
  constructor(
    @Inject(CHANNEL_REGISTRY)
    private readonly channels: ChannelRegistry,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repository: NotificationRepository,
    @Inject(NOTIFICATION_DISPATCHER)
    private readonly dispatcher: NotificationDispatcher,
  ) {}

  async execute(input: SendNotificationInput): Promise<SendNotificationOutput> {
    const channel = this.channels.resolve(input.channel); // lança se não configurado
    const content = NotificationContent.create(input.body, input.subject);

    // regra de negócio do canal (ex.: SMS <= 160 chars) — capability, não if
    channel.validate(content);

    const rejected: { recipient: string; reason: string }[] = [];
    const notifications: Notification[] = [];

    for (const raw of input.recipients) {
      try {
        const recipient = Recipient.create(input.channel, raw);
        if (!channel.supports(recipient)) {
          throw new Error(`Channel ${input.channel} does not support recipient`);
        }
        notifications.push(
          Notification.create({
            campaignId: input.campaignId,
            recipient,
            content,
          }),
        );
      } catch (err) {
        rejected.push({ recipient: raw, reason: (err as Error).message });
      }
    }

    if (notifications.length > 0) {
      await this.repository.saveMany(notifications);
      await this.dispatcher.dispatchBatch(
        notifications.map((n) => ({
          notificationId: n.id,
          channel: n.channel,
        })),
      );
    }

    return {
      campaignId: input.campaignId,
      channel: input.channel,
      queued: notifications.length,
      rejected,
    };
  }
}
