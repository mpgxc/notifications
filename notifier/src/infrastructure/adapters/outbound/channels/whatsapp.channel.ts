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
 * Outbound Adapter de canal: WhatsApp Cloud API (simulado).
 * Numa implementação real, validate() checaria se o body referencia um
 * template aprovado e supports() consideraria a janela de 24h. Aqui fica
 * o gancho explícito de onde essas regras moram.
 */
@Injectable()
export class WhatsAppChannel implements NotificationChannel {
  readonly type = ChannelType.WHATSAPP;
  private readonly logger = new Logger(WhatsAppChannel.name);

  supports(recipient: Recipient): boolean {
    return recipient.channel === ChannelType.WHATSAPP;
  }

  validate(_content: NotificationContent): void {
    // gancho: validação de template aprovado entraria aqui
  }

  async send(notification: Notification): Promise<DeliveryReceipt> {
    this.logger.log(`[WhatsApp] -> ${notification.recipient.address}`);
    return { providerMessageId: randomUUID() };
  }
}
