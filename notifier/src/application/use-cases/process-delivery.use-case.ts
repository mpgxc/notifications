import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  CHANNEL_REGISTRY,
  ChannelRegistry,
} from '../../domain/ports/notification-channel.port';
import {
  NOTIFICATION_REPOSITORY,
  NotificationRepository,
} from '../../domain/ports/notification.ports';
import { ProcessDeliveryInput } from '../dtos/notification.dto';

/**
 * Use Case consumido pelos background workers (um por canal).
 * Resolve o canal a partir da própria notificação — o worker não precisa
 * saber QUAL canal está processando; o registry entrega o adapter certo.
 * Lança em falha retryável para o adapter da fila reprocessar.
 */
@Injectable()
export class ProcessDeliveryUseCase {
  private readonly logger = new Logger(ProcessDeliveryUseCase.name);

  constructor(
    @Inject(CHANNEL_REGISTRY)
    private readonly channels: ChannelRegistry,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repository: NotificationRepository,
  ) {}

  async execute(input: ProcessDeliveryInput): Promise<void> {
    const notification = await this.repository.findById(input.notificationId);
    if (!notification) {
      this.logger.warn(`Notification ${input.notificationId} not found`);
      return;
    }

    if (!notification.canRetry()) {
      this.logger.log(
        `Notification ${notification.id} in terminal state (${notification.status})`,
      );
      return; // idempotente
    }

    const channel = this.channels.resolve(notification.channel);

    try {
      const { providerMessageId } = await channel.send(notification);
      notification.markAsDelivered(providerMessageId);
      await this.repository.save(notification);
    } catch (err) {
      notification.markAsFailed((err as Error).message);
      await this.repository.save(notification);

      if (notification.canRetry()) {
        throw err; // sinaliza retry à fila
      }
      this.logger.error(
        `Notification ${notification.id} exhausted retries: ${notification.failureReason}`,
      );
    }
  }
}
