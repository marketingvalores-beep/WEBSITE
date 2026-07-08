import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsIn, IsOptional, IsString, IsUrl } from 'class-validator';

export const DOCUMENT_TYPES = ['pdf', 'image', 'video', 'audio', 'zip', 'link'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export class UpsertDocumentDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ enum: DOCUMENT_TYPES })
  @IsIn(DOCUMENT_TYPES)
  type: DocumentType;

  @ApiProperty()
  @IsUrl({ require_tld: false })
  fileUrl: string;

  @ApiProperty({ type: [String], description: 'Keywords that make the AI auto-send this document' })
  @IsArray()
  @IsString({ each: true })
  triggerKeywords: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;
}
