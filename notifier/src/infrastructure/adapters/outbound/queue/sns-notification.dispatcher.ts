import { Injectable } from '@nestjs/common';
import {
  PublishBatchCommand,
  PublishCommand,
  SNSClient,
} from '@aws-sdk/client-sns';
import { randomUUID } from 'node:crypto';
import { ChannelType } from '../../../../domain/value-objects/channel.vo';
import { NotificationDispatcher } from '../../../../domain/ports/notification.ports';
import { NotificationMessageBody } from './transport.constants';

/**
 * Outbound Adapter (Secondary): NotificationDispatcher sobre SNS.
 * Publica UMA vez no tópico, com o MessageAttribute `channel`. O roteamento
 * para a SQS de cada canal é responsabilidade da FilterPolicy das subscriptions
 * (infra/IaC) — o código não conhece as filas, só o tópico.
 */
@Injectable()
export class SnsNotificationDispatcher implements NotificationDispatcher {
  private readonly sns = new SNSClient({
    region: process.env.AWS_REGION ?? 'us-east-1',
  });
  private readonly topicArn = process.env.SNS_TOPIC_ARN ?? '';

  async dispatch(notificationId: string, channel: ChannelType): Promise<void> {
    await this.sns.send(
      new PublishCommand({
        TopicArn: this.topicArn,
        Message: this.body(notificationId, channel),
        MessageAttributes: this.attrs(channel),
      }),
    );
  }

  async dispatchBatch(
    items: { notificationId: string; channel: ChannelType }[],
  ): Promise<void> {
    // SNS PublishBatch aceita até 10 por chamada
    for (let i = 0; i < items.length; i += 10) {
      const slice = items.slice(i, i + 10);
      await this.sns.send(
        new PublishBatchCommand({
          TopicArn: this.topicArn,
          PublishBatchRequestEntries: slice.map((item) => ({
            Id: randomUUID(),
            Message: this.body(item.notificationId, item.channel),
            MessageAttributes: this.attrs(item.channel),
          })),
        }),
      );
    }
  }

  private body(notificationId: string, channel: ChannelType): string {
    const payload: NotificationMessageBody = { notificationId, channel };
    return JSON.stringify(payload);
  }

  private attrs(channel: ChannelType) {
    return {
      channel: { DataType: 'String', StringValue: channel },
    };
  }
}
