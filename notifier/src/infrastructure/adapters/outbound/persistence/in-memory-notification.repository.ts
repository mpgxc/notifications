import { Injectable } from '@nestjs/common';
import { Notification } from '../../../../domain/entities/notification.entity';
import { NotificationRepository } from '../../../../domain/ports/notification.ports';

/**
 * Outbound Adapter (Secondary): NotificationRepository in-memory.
 * Trocar por TypeORM/Dynamo não altera domínio nem use cases.
 */
@Injectable()
export class InMemoryNotificationRepository implements NotificationRepository {
  private readonly store = new Map<string, Notification>();

  async save(notification: Notification): Promise<void> {
    this.store.set(notification.id, notification);
  }

  async saveMany(notifications: Notification[]): Promise<void> {
    for (const n of notifications) {
      this.store.set(n.id, n);
    }
  }

  async findById(id: string): Promise<Notification | null> {
    return this.store.get(id) ?? null;
  }
}
