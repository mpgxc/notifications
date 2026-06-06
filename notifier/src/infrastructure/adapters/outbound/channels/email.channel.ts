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
 * Outbound Adapter de canal: Email via SES (simulado).
 * Regra do canal: email exige subject. Isso é uma capability, não um if
 * espalhado no use case.
 */
@Injectable()
export class EmailChannel implements NotificationChannel {
  readonly type = ChannelType.EMAIL;
  private readonly logger = new Logger(EmailChannel.name);

  supports(recipient: Recipient): boolean {
    return recipient.channel === ChannelType.EMAIL;
  }

  validate(content: NotificationContent): void {
    if (!content.subject) {
      throw new Error('Email channel requires a subject');
    }
  }

  async send(notification: Notification): Promise<DeliveryReceipt> {
    if (notification.recipient.address.endsWith('@fail.test')) {
      throw new Error('SES rejected the message');
    }
    this.logger.log(
      `[SES] "${notification.content.subject}" -> ${notification.recipient.address}`,
    );
    return { providerMessageId: randomUUID() };
  }
}
