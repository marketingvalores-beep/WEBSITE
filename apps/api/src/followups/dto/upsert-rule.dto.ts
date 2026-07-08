import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpsertFollowUpRuleDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ description: 'Minutes to wait after the last inbound message before sending this follow-up' })
  @IsInt()
  @Min(1)
  delayMinutes: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  order?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  promptHint?: string;
}
