import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { SendNotificationUseCase } from '../../../../application/use-cases/send-notification.use-case';
import { SendNotificationOutput } from '../../../../application/dtos/notification.dto';
import { SendNotificationRequest } from './send-notification.request';

/**
 * Inbound Adapter (Primary): entrada HTTP. Fino — traduz HTTP <-> DTO e delega.
 */
@Controller('notifications')
export class NotificationController {
  constructor(private readonly sendNotification: SendNotificationUseCase) {}

  @Post()
  @HttpCode(202)
  async send(
    @Body() req: SendNotificationRequest,
  ): Promise<SendNotificationOutput> {
    return this.sendNotification.execute({
      campaignId: req.campaignId,
      channel: req.channel,
      subject: req.subject ?? null,
      body: req.body,
      recipients: req.recipients,
    });
  }
}
