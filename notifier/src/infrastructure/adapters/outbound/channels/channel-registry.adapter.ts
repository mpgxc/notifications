import { Inject, Injectable } from '@nestjs/common';
import { ChannelType } from '../../../../domain/value-objects/channel.vo';
import {
  ChannelRegistry,
  NOTIFICATION_CHANNELS,
  NotificationChannel,
} from '../../../../domain/ports/notification-channel.port';

export class ChannelNotConfiguredError extends Error {
  constructor(type: ChannelType) {
    super(`Channel not configured: ${type}`);
  }
}

/**
 * Outbound Adapter: implementação do ChannelRegistry port.
 * Recebe TODOS os canais via multi-injeção e indexa por tipo.
 * Registrar um novo canal = adicionar um provider ao array NOTIFICATION_CHANNELS.
 */
@Injectable()
export class InMemoryChannelRegistry implements ChannelRegistry {
  private readonly map = new Map<ChannelType, NotificationChannel>();

  constructor(
    @Inject(NOTIFICATION_CHANNELS) channels: NotificationChannel[],
  ) {
    for (const channel of channels) {
      this.map.set(channel.type, channel);
    }
  }

  resolve(type: ChannelType): NotificationChannel {
    const channel = this.map.get(type);
    if (!channel) {
      throw new ChannelNotConfiguredError(type);
    }
    return channel;
  }

  available(): ChannelType[] {
    return [...this.map.keys()];
  }
}
