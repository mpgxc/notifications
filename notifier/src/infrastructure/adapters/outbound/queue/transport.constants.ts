import { ChannelType } from '../../../../domain/value-objects/channel.vo';

/**
 * Transporte. SNS é o ponto único de publicação; o fan-out para uma SQS
 * por canal é feito por SUBSCRIPTION FILTER POLICY no atributo `channel`:
 *
 *   SNS topic "notifications"
 *     ├─ sub (FilterPolicy channel=EMAIL)    -> SQS notifications-email
 *     ├─ sub (FilterPolicy channel=SMS)      -> SQS notifications-sms
 *     ├─ sub (FilterPolicy channel=WHATSAPP) -> SQS notifications-whatsapp
 *     ├─ sub (FilterPolicy channel=PUSH)     -> SQS notifications-push
 *     └─ sub (FilterPolicy channel=IN_APP)   -> SQS notifications-in-app
 *
 * Cada SQS tem seu worker, sua concurrency, sua DLQ e seu redrive — assim um
 * burst de email não atrasa um OTP de SMS (blast radius isolado).
 */
export const SQS_QUEUE_URLS: Record<ChannelType, string> = {
  [ChannelType.EMAIL]:
    process.env.SQS_EMAIL_URL ?? 'notifications-email',
  [ChannelType.SMS]: process.env.SQS_SMS_URL ?? 'notifications-sms',
  [ChannelType.WHATSAPP]:
    process.env.SQS_WHATSAPP_URL ?? 'notifications-whatsapp',
  [ChannelType.PUSH]: process.env.SQS_PUSH_URL ?? 'notifications-push',
  [ChannelType.IN_APP]:
    process.env.SQS_IN_APP_URL ?? 'notifications-in-app',
};

export interface NotificationMessageBody {
  notificationId: string;
  channel: ChannelType;
}
