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
 * Outbound Adapter de canal: Push via FCM (simulado).
 * Push exige título (subject) e tem corpo curto.
 */
@Injectable()
export class PushChannel implements NotificationChannel {
  readonly type = ChannelType.PUSH;
  private readonly logger = new Logger(PushChannel.name);

  supports(recipient: Recipient): boolean {
    return recipient.channel === ChannelType.PUSH;
  }

  validate(content: NotificationContent): void {
    if (!content.subject) {
      throw new Error('Push channel requires a title (subject)');
    }
  }

  async send(notification: Notification): Promise<DeliveryReceipt> {
    this.logger.log(
      `[FCM Push] "${notification.content.subject}" -> token ${notification.recipient.address.slice(0, 8)}…`,
    );
    return { providerMessageId: randomUUID() };
  }
}
