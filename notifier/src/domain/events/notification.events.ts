import { ChannelType } from "../value-objects/channel.vo";

/**
 * Domain Events: fatos do domínio, nomeados no passado.
 */
export interface DomainEvent {
  readonly occurredAt: Date;
}

export class NotificationQueued implements DomainEvent {
  readonly occurredAt = new Date();
  constructor(
    public readonly notificationId: string,
    public readonly channel: ChannelType,
  ) {}
}

export class NotificationDelivered implements DomainEvent {
  readonly occurredAt = new Date();
  constructor(
    public readonly notificationId: string,
    public readonly providerMessageId: string,
  ) {}
}

export class NotificationFailed implements DomainEvent {
  readonly occurredAt = new Date();
  constructor(
    public readonly notificationId: string,
    public readonly reason: string,
    public readonly attempts: number,
  ) {}
}
