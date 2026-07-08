import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateCampaignDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ description: 'Name of a WhatsApp message template pre-approved by Meta' })
  @IsString()
  templateName: string;

  @ApiProperty({ type: [String], description: 'Only contacts with at least one of these tags are targeted' })
  @IsArray()
  @IsString({ each: true })
  targetTags: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;
}
