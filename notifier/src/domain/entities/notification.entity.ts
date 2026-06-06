import { randomUUID } from "node:crypto";
import {
  DomainEvent,
  NotificationDelivered,
  NotificationFailed,
  NotificationQueued,
} from "../events/notification.events";
import { ChannelType } from "../value-objects/channel.vo";
import { NotificationContent } from "../value-objects/notification-content.vo";
import { Recipient } from "../value-objects/recipient.vo";

export enum DeliveryStatus {
  PENDING = "PENDING",
  DELIVERED = "DELIVERED",
  FAILED = "FAILED",
}

const MAX_ATTEMPTS = 3;

/**
 * Aggregate Root: 1 notificação = 1 canal = 1 estado de entrega.
 * O canal vem implícito no Recipient (recipient.channel), garantindo que
 * destinatário e canal nunca fiquem inconsistentes.
 * Toda transição de estado e a política de retry moram aqui — não na infra.
 */
export class Notification {
  private _events: DomainEvent[] = [];

  private constructor(
    public readonly id: string,
    public readonly campaignId: string,
    public readonly recipient: Recipient,
    public readonly content: NotificationContent,
    private _status: DeliveryStatus,
    private _attempts: number,
    private _failureReason: string | null,
    public readonly createdAt: Date,
  ) {}

  static create(params: {
    campaignId: string;
    recipient: Recipient;
    content: NotificationContent;
  }): Notification {
    const n = new Notification(
      randomUUID(),
      params.campaignId,
      params.recipient,
      params.content,
      DeliveryStatus.PENDING,
      0,
      null,
      new Date(),
    );
    n._events.push(new NotificationQueued(n.id, n.channel));
    return n;
  }

  static restore(props: {
    id: string;
    campaignId: string;
    recipient: Recipient;
    content: NotificationContent;
    status: DeliveryStatus;
    attempts: number;
    failureReason: string | null;
    createdAt: Date;
  }): Notification {
    return new Notification(
      props.id,
      props.campaignId,
      props.recipient,
      props.content,
      props.status,
      props.attempts,
      props.failureReason,
      props.createdAt,
    );
  }

  /** O canal é derivado do destinatário — fonte única de verdade. */
  get channel(): ChannelType {
    return this.recipient.channel;
  }
  get status(): DeliveryStatus {
    return this._status;
  }
  get attempts(): number {
    return this._attempts;
  }
  get failureReason(): string | null {
    return this._failureReason;
  }

  markAsDelivered(providerMessageId: string): void {
    if (this._status === DeliveryStatus.DELIVERED) {
      return; // idempotente
    }
    this._status = DeliveryStatus.DELIVERED;
    this._failureReason = null;
    this._events.push(new NotificationDelivered(this.id, providerMessageId));
  }

  markAsFailed(reason: string): void {
    this._attempts += 1;
    this._failureReason = reason;
    if (this._attempts >= MAX_ATTEMPTS) {
      this._status = DeliveryStatus.FAILED;
    }
    this._events.push(new NotificationFailed(this.id, reason, this._attempts));
  }

  canRetry(): boolean {
    return (
      this._status !== DeliveryStatus.DELIVERED && this._attempts < MAX_ATTEMPTS
    );
  }

  pullEvents(): DomainEvent[] {
    const events = [...this._events];
    this._events = [];
    return events;
  }
}
