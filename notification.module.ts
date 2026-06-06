import { Module } from '@nestjs/common';

import { ProcessDeliveryUseCase } from '../../application/use-cases/process-delivery.use-case';
import { SendNotificationUseCase } from '../../application/use-cases/send-notification.use-case';
import { ChannelType } from '../../domain/value-objects/channel.vo';
import {
  CHANNEL_REGISTRY,
  NOTIFICATION_CHANNELS,
  NotificationChannel,
} from '../../domain/ports/notification-channel.port';
import {
  NOTIFICATION_DISPATCHER,
  NOTIFICATION_REPOSITORY,
} from '../../domain/ports/notification.ports';

import { NotificationController } from '../adapters/inbound/http/notification.controller';
import { SqsChannelConsumer } from '../adapters/inbound/queue/sqs-channel.consumer';

import { InMemoryChannelRegistry } from '../adapters/outbound/channels/channel-registry.adapter';
import { EmailChannel } from '../adapters/outbound/channels/email.channel';
import { SmsChannel } from '../adapters/outbound/channels/sms.channel';
import { WhatsAppChannel } from '../adapters/outbound/channels/whatsapp.channel';
import { PushChannel } from '../adapters/outbound/channels/push.channel';
import { InAppChannel } from '../adapters/outbound/channels/in-app.channel';
import { InMemoryNotificationRepository } from '../adapters/outbound/persistence/in-memory-notification.repository';
import { SnsNotificationDispatcher } from '../adapters/outbound/queue/sns-notification.dispatcher';

/**
 * Composition Root do bounded context Notifications.
 *
 * Adicionar um canal novo = 2 passos, ambos AQUI:
 *   1. criar o adapter (implements NotificationChannel)
 *   2. registrá-lo no array NOTIFICATION_CHANNELS e instanciar seu consumer
 * Domínio, use cases e o resto da infra não mudam (Dependency Rule).
 *
 * Cada canal ganha seu próprio SqsChannelConsumer com concurrency calibrada:
 * push/in-app aguentam muita paralelização; SMS/WhatsApp são rate-limitados.
 */
const CHANNEL_CONCURRENCY: Record<ChannelType, number> = {
  [ChannelType.EMAIL]: 20,
  [ChannelType.SMS]: 5,
  [ChannelType.WHATSAPP]: 5,
  [ChannelType.PUSH]: 50,
  [ChannelType.IN_APP]: 50,
};

/** Helper: cria um provider de consumer dedicado a um canal. */
function consumerFor(channel: ChannelType) {
  return {
    provide: `SQS_CONSUMER_${channel}`,
    useFactory: (useCase: ProcessDeliveryUseCase) =>
      new SqsChannelConsumer(channel, CHANNEL_CONCURRENCY[channel], useCase),
    inject: [ProcessDeliveryUseCase],
  };
}

@Module({
  controllers: [NotificationController],
  providers: [
    // Use Cases
    SendNotificationUseCase,
    ProcessDeliveryUseCase,

    // Canais concretos (cada um é um adapter)
    EmailChannel,
    SmsChannel,
    WhatsAppChannel,
    PushChannel,
    InAppChannel,

    // Multi-injeção: junta todos os canais num array para o registry
    {
      provide: NOTIFICATION_CHANNELS,
      useFactory: (
        email: EmailChannel,
        sms: SmsChannel,
        whatsapp: WhatsAppChannel,
        push: PushChannel,
        inApp: InAppChannel,
      ): NotificationChannel[] => [email, sms, whatsapp, push, inApp],
      inject: [EmailChannel, SmsChannel, WhatsAppChannel, PushChannel, InAppChannel],
    },

    // Bindings port -> adapter
    { provide: CHANNEL_REGISTRY, useClass: InMemoryChannelRegistry },
    { provide: NOTIFICATION_REPOSITORY, useClass: InMemoryNotificationRepository },
    { provide: NOTIFICATION_DISPATCHER, useClass: SnsNotificationDispatcher },

    // Um background worker (consumer SQS) por canal
    consumerFor(ChannelType.EMAIL),
    consumerFor(ChannelType.SMS),
    consumerFor(ChannelType.WHATSAPP),
    consumerFor(ChannelType.PUSH),
    consumerFor(ChannelType.IN_APP),
  ],
})
export class NotificationModule {}
