import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  DeleteMessageCommand,
  Message,
  ReceiveMessageCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';
import { ChannelType } from '../../../../domain/value-objects/channel.vo';
import { ProcessDeliveryUseCase } from '../../../../application/use-cases/process-delivery.use-case';
import {
  NotificationMessageBody,
  SQS_QUEUE_URLS,
} from '../../outbound/queue/transport.constants';

/**
 * Inbound Adapter (background worker): consome UMA fila SQS (um canal).
 * Instanciado uma vez por canal pelo módulo, cada um com sua concurrency.
 * Não deletar a mensagem em erro => SQS reentrega após o visibility timeout
 * e, esgotada a maxReceiveCount, manda para a DLQ (configurado no IaC).
 *
 * Mensagens vindas de SNS chegam "envelopadas"; extraímos o Message interno.
 */
@Injectable()
export class SqsChannelConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger: Logger;
  private readonly sqs = new SQSClient({
    region: process.env.AWS_REGION ?? 'us-east-1',
  });
  private running = false;

  constructor(
    private readonly channel: ChannelType,
    private readonly concurrency: number,
    private readonly processDelivery: ProcessDeliveryUseCase,
  ) {
    this.logger = new Logger(`SqsConsumer:${channel}`);
  }

  onModuleInit(): void {
    if (process.env.SQS_CONSUMERS_ENABLED !== 'true') {
      this.logger.log('Consumer disabled (set SQS_CONSUMERS_ENABLED=true)');
      return;
    }
    this.running = true;
    for (let i = 0; i < this.concurrency; i++) {
      void this.loop();
    }
  }

  onModuleDestroy(): void {
    this.running = false;
  }

  private async loop(): Promise<void> {
    const queueUrl = SQS_QUEUE_URLS[this.channel];
    while (this.running) {
      try {
        const res = await this.sqs.send(
          new ReceiveMessageCommand({
            QueueUrl: queueUrl,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 20, // long polling
          }),
        );
        for (const message of res.Messages ?? []) {
          await this.handle(queueUrl, message);
        }
      } catch (err) {
        this.logger.error(`Poll error: ${(err as Error).message}`);
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  private async handle(queueUrl: string, message: Message): Promise<void> {
    try {
      const body = this.unwrap(message.Body ?? '{}');
      await this.processDelivery.execute({
        notificationId: body.notificationId,
      });
      // sucesso (ou estado terminal) => remove da fila
      await this.sqs.send(
        new DeleteMessageCommand({
          QueueUrl: queueUrl,
          ReceiptHandle: message.ReceiptHandle,
        }),
      );
    } catch {
      // não deleta: SQS reentrega; DLQ após maxReceiveCount
      this.logger.warn('Delivery failed, leaving message for redelivery');
    }
  }

  /** SNS->SQS envelopa a mensagem em { Message: "..." }. */
  private unwrap(raw: string): NotificationMessageBody {
    const parsed = JSON.parse(raw);
    const inner =
      typeof parsed.Message === 'string' ? JSON.parse(parsed.Message) : parsed;
    return inner as NotificationMessageBody;
  }
}
