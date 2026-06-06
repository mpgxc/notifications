import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { ChannelType } from '../../../../domain/value-objects/channel.vo';

/**
 * Request DTO do Inbound Adapter HTTP. Validação de transporte aqui;
 * validação de negócio nos Value Objects e nas capabilities do canal.
 */
export class SendNotificationRequest {
  @IsString()
  @MinLength(1)
  campaignId!: string;

  @IsEnum(ChannelType)
  channel!: ChannelType;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsString()
  @MinLength(1)
  body!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50_000)
  @IsString({ each: true })
  recipients!: string[];
}
