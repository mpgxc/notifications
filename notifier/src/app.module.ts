import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NotificationModule } from './infrastructure/config/notification.module';

/**
 * Frameworks & Drivers: camada mais externa.
 * Transporte (SNS/SQS) é configurado nos adapters via env; aqui só montamos
 * o bounded context.
 */
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), NotificationModule],
})
export class AppModule {}
