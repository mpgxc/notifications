/**
 * Value Object: conteúdo da notificação.
 * `subject` só faz sentido em alguns canais (email/push); SMS/in-app podem
 * ignorá-lo. A regra de "qual canal exige o quê" NÃO mora aqui — mora na
 * capability `validate()` de cada canal (ver NotificationChannel port).
 */
export class NotificationContent {
  private constructor(
    public readonly body: string,
    public readonly subject: string | null,
  ) {}

  static create(body: string, subject?: string | null): NotificationContent {
    if (!body?.trim()) {
      throw new Error('Notification body cannot be empty');
    }
    return new NotificationContent(body, subject?.trim() || null);
  }
}
