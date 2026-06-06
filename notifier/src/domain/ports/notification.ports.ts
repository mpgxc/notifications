import { Notification } from "../entities/notification.entity";
import { ChannelType } from "../value-objects/channel.vo";

/**
 * Secondary Port (Repository): persistência das notificações.
 */
export interface NotificationRepository {
  save(notification: Notification): Promise<void>;
  saveMany(notifications: Notification[]): Promise<void>;
  findById(id: string): Promise<Notification | null>;
}

export const NOTIFICATION_REPOSITORY = Symbol("NotificationRepository");

/**
 * Secondary Port: roteamento para a fila do canal.
 * A implementação publica em SNS com o atributo `channel`, e o fan-out
 * (SNS subscription filter -> SQS por canal) acontece na infra.
 */
export interface NotificationDispatcher {
  dispatch(notificationId: string, channel: ChannelType): Promise<void>;
  dispatchBatch(
    items: { notificationId: string; channel: ChannelType }[],
  ): Promise<void>;
}

export const NOTIFICATION_DISPATCHER = Symbol("NotificationDispatcher");
