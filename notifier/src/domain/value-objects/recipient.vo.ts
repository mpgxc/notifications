import { ChannelType } from './channel.vo';

/**
 * Value Object: destinatário. O formato do "endereço" depende do canal —
 * email, telefone E.164, device token ou userId interno.
 * A validação de FORMATO mora aqui (negócio); a de transporte fica no DTO HTTP.
 */
export class Recipient {
  private static readonly EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  private static readonly E164 = /^\+[1-9]\d{7,14}$/;

  private constructor(
    public readonly channel: ChannelType,
    public readonly address: string,
  ) {}

  static create(channel: ChannelType, raw: string): Recipient {
    const value = raw?.trim();
    if (!value) {
      throw new Error('Recipient address cannot be empty');
    }

    switch (channel) {
      case ChannelType.EMAIL:
        if (!Recipient.EMAIL.test(value.toLowerCase())) {
          throw new Error(`Invalid email recipient: "${raw}"`);
        }
        return new Recipient(channel, value.toLowerCase());

      case ChannelType.SMS:
      case ChannelType.WHATSAPP:
        if (!Recipient.E164.test(value)) {
          throw new Error(`Invalid phone (E.164) recipient: "${raw}"`);
        }
        return new Recipient(channel, value);

      case ChannelType.PUSH:
        // device token: opaco, só não pode ser vazio
        return new Recipient(channel, value);

      case ChannelType.IN_APP:
        // userId interno
        return new Recipient(channel, value);

      default:
        throw new Error(`Unsupported channel: ${channel}`);
    }
  }

  equals(other: Recipient): boolean {
    return this.channel === other.channel && this.address === other.address;
  }
}
