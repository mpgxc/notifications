import { Notification } from '../entities/notification.entity';
import { NotificationContent } from '../value-objects/notification-content.vo';
import { Recipient } from '../value-objects/recipient.vo';
import { ChannelType } from '../value-objects/channel.vo';

export interface DeliveryReceipt {
  providerMessageId: string;
}

/**
 * Secondary Port — contrato comum de TODO canal.
 * As "capabilities" (supports/validate) deixam o domínio perguntar ao canal
 * o que ele aceita, em vez de espalhar `if (channel === 'WHATSAPP')` pelo código.
 * Adicionar um canal = implementar esta interface. Domínio e use case não mudam.
 */
export interface NotificationChannel {
  readonly type: ChannelType;

  /** Capability: este canal consegue entregar para este destinatário? */
  supports(recipient: Recipient): boolean;

  /** Capability: o conteúdo respeita as regras do canal? (ex.: SMS <= 160) */
  validate(content: NotificationContent): void; // lança em caso de violação

  /** Efeito: entrega de fato. */
  send(notification: Notification): Promise<DeliveryReceipt>;
}

/** Token para multi-injeção dos canais disponíveis. */
export const NOTIFICATION_CHANNELS = Symbol('NotificationChannels');

/**
 * Secondary Port: resolve um canal pelo seu tipo (Strategy + Registry).
 */
export interface ChannelRegistry {
  resolve(type: ChannelType): NotificationChannel;
  available(): ChannelType[];
}

export const CHANNEL_REGISTRY = Symbol('ChannelRegistry');
