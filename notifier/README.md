# Multi-Channel Notifier — DDD + Hexagonal + Clean Architecture (NestJS 11)

Serviço de notificação multi-canal (email, SMS, WhatsApp, push, in-app) com
fila por canal e background worker por canal. Evolução do `mailer` email-only.

## Decisões desta versão
- **1 notificação = 1 canal.** O `channel` é derivado do `Recipient`, então
  destinatário e canal nunca ficam inconsistentes. Sem matriz de status.
- **Transporte SNS -> SQS, uma fila por canal.** Publica-se UMA vez no tópico SNS
  com o `MessageAttribute channel`; o fan-out é feito por *filter policy* das
  subscriptions. Cada SQS tem worker, concurrency, DLQ e redrive próprios — um
  burst de email não atrasa um OTP de SMS (blast radius isolado).
- **Canal = Strategy + capability.** Cada canal implementa `NotificationChannel`
  com `supports()` e `validate()`. Regras como "SMS <= 160" ou "push exige título"
  moram no canal, não num `switch` espalhado pelo use case.

## Como crescer (adicionar um canal)
Dois passos, ambos no `notification.module.ts`:
1. criar o adapter `XyzChannel implements NotificationChannel`;
2. registrá-lo no array `NOTIFICATION_CHANNELS` e instanciar seu `consumerFor()`.

Domínio, use cases e o restante da infra **não mudam** (Dependency Rule).

## Onde cada conceito mora
### DDD
| Conceito | Arquivo |
|---|---|
| Aggregate Root | `domain/entities/notification.entity.ts` |
| Value Objects | `recipient.vo.ts`, `notification-content.vo.ts`, `channel.vo.ts` |
| Domain Events | `domain/events/notification.events.ts` |
| Repository (contrato) | `NotificationRepository` |
| Bounded Context | `NotificationModule` |

### Hexagonal (Ports & Adapters)
| Conceito | Arquivo |
|---|---|
| Primary Ports | `SendNotificationUseCase`, `ProcessDeliveryUseCase` |
| Secondary Ports | `notification-channel.port.ts`, `notification.ports.ts` |
| Inbound Adapters | `http/notification.controller.ts`, `queue/sqs-channel.consumer.ts` |
| Outbound Adapters | `channels/*.channel.ts`, `persistence/*`, `queue/sns-*` |
| Composition Root | `config/notification.module.ts` |

### Clean Architecture
Dependências apontam para dentro. Os testes em `test/notification.spec.ts`
exercitam domínio + use cases com test doubles, **sem AWS e sem NestJS** — prova
viva de que o núcleo não depende de framework.

## Rodar
    npm install
    npm test                 # roda sem AWS (núcleo isolado)
    npm run start:dev        # API HTTP; consumers desligados por padrão

Para ligar os consumers SQS, configure as envs e `SQS_CONSUMERS_ENABLED=true`:
`SNS_TOPIC_ARN`, `AWS_REGION`, `SQS_EMAIL_URL`, `SQS_SMS_URL`,
`SQS_WHATSAPP_URL`, `SQS_PUSH_URL`, `SQS_IN_APP_URL`. Emails terminados em
`@fail.test` falham de propósito para exercitar o retry.

## Infra (IaC, fora deste repo)
A *filter policy* de cada subscription SNS é o coração do fan-out:
    { "channel": ["EMAIL"] }   // subscription da SQS de email
    { "channel": ["SMS"] }     // subscription da SQS de SMS
Cada SQS deve ter `RedrivePolicy` apontando para uma DLQ por canal.
