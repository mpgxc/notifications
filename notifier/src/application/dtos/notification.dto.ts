import { ChannelType } from '../../domain/value-objects/channel.vo';

/**
 * DTOs da fronteira de aplicação. Não vazam Value Objects/entidades.
 */
export interface SendNotificationInput {
  campaignId: string;
  channel: ChannelType;
  subject?: string | null;
  body: string;
  recipients: string[]; // formato depende do canal (email, fone, token, userId)
}

export interface SendNotificationOutput {
  campaignId: string;
  channel: ChannelType;
  queued: number;
  rejected: { recipient: string; reason: string }[];
}

export interface ProcessDeliveryInput {
  notificationId: string;
}
