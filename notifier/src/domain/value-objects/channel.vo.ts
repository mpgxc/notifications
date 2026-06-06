/**
 * Value Object: o canal pelo qual a notificação será entregue.
 * É parte da Ubiquitous Language do contexto Notifications.
 */
export enum ChannelType {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  WHATSAPP = 'WHATSAPP',
  PUSH = 'PUSH',
  IN_APP = 'IN_APP',
}

export function isChannelType(value: string): value is ChannelType {
  return Object.values(ChannelType).includes(value as ChannelType);
}
