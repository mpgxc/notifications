import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Notification } from '../../../../domain/entities/notification.entity';
import { ChannelType } from '../../../../domain/value-objects/channel.vo';
import { NotificationContent } from '../../../../domain/value-objects/notification-content.vo';
import { Recipient } from '../../../../domain/value-objects/recipient.vo';
import {
  DeliveryReceipt,
  NotificationChannel,
} from '../../../../domain/ports/notification-channel.port';

/**
 * Outbound Adapter de canal: In-App.
 * Não há provider externo — a "entrega" é persistir o item na caixa do usuário
 * (aqui simplificado para log). É o que torna explícito que canal != transporte.
 */
@Injectable()
export class InAppChannel implements NotificationChannel {
  readonly type = ChannelType.IN_APP;
  private readonly logger = new Logger(InAppChannel.name);

  supports(recipient: Recipient): boolean {
    return recipient.channel === ChannelType.IN_APP;
  }

  validate(_content: NotificationContent): void {
    // in-app aceita qualquer conteúdo não-vazio (já garantido pelo VO)
  }

  async send(notification: Notification): Promise<DeliveryReceipt> {
    this.logger.log(
      `[In-App] inbox de userId=${notification.recipient.address}`,
    );
    return { providerMessageId: randomUUID() };
  }
}
