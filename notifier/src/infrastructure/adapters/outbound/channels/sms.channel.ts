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

const SMS_MAX_LENGTH = 160;

/**
 * Outbound Adapter de canal: SMS via Twilio (simulado).
 * Regra do canal: limite de 160 caracteres por segmento.
 */
@Injectable()
export class SmsChannel implements NotificationChannel {
  readonly type = ChannelType.SMS;
  private readonly logger = new Logger(SmsChannel.name);

  supports(recipient: Recipient): boolean {
    return recipient.channel === ChannelType.SMS;
  }

  validate(content: NotificationContent): void {
    if (content.body.length > SMS_MAX_LENGTH) {
      throw new Error(
        `SMS body exceeds ${SMS_MAX_LENGTH} chars (got ${content.body.length})`,
      );
    }
  }

  async send(notification: Notification): Promise<DeliveryReceipt> {
    this.logger.log(`[Twilio SMS] -> ${notification.recipient.address}`);
    return { providerMessageId: randomUUID() };
  }
}
