import { ApiProperty } from '@nestjs/swagger';
import { ConversationStage } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpdateConversationDto {
  @ApiProperty({ enum: ConversationStage, required: false })
  @IsOptional()
  @IsEnum(ConversationStage)
  stage?: ConversationStage;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  assignedUserId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  aiEnabled?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  purchaseProbability?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  estimatedDealValue?: number;
}
