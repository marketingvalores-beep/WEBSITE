import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappClientService } from '../whatsapp/whatsapp-client.service';
import { WhatsappNumbersService } from '../whatsapp/whatsapp-numbers.service';
import { UpsertDocumentDto } from './dto/upsert-document.dto';

const MEDIA_TYPE_MAP: Record<string, 'image' | 'document' | 'audio' | 'video'> = {
  pdf: 'document',
  zip: 'document',
  image: 'image',
  video: 'video',
  audio: 'audio',
  link: 'document',
};

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsappClient: WhatsappClientService,
    private readonly numbersService: WhatsappNumbersService,
  ) {}

  create(companyId: string, dto: UpsertDocumentDto) {
    return this.prisma.document.create({ data: { companyId, ...dto } });
  }

  list(companyId: string) {
    return this.prisma.document.findMany({ where: { companyId }, orderBy: { createdAt: 'desc' } });
  }

  update(companyId: string, id: string, dto: Partial<UpsertDocumentDto>) {
    return this.prisma.document.updateMany({ where: { id, companyId }, data: dto });
  }

  remove(companyId: string, id: string) {
    return this.prisma.document.deleteMany({ where: { id, companyId } });
  }

  /** Finds the best-matching document for free-text user intent, if any. */
  async findByKeywordMatch(companyId: string, text: string) {
    const documents = await this.prisma.document.findMany({ where: { companyId } });
    const normalized = text.toLowerCase();
    return documents.find((doc) => doc.triggerKeywords.some((kw) => normalized.includes(kw.toLowerCase())));
  }

  /** Sends a stored document to a contact through the WhatsApp number tied to the conversation. */
  async sendDocumentToConversation(params: {
    companyId: string;
    documentId: string;
    to: string;
    phoneNumberId: string;
  }) {
    const document = await this.prisma.document.findFirst({
      where: { id: params.documentId, companyId: params.companyId },
    });
    if (!document) throw new NotFoundException('Document not found');

    const accessToken = await this.numbersService.getDecryptedToken(params.phoneNumberId);
    const mediaType = MEDIA_TYPE_MAP[document.type] ?? 'document';

    await this.whatsappClient.sendMedia({
      phoneNumberId: params.phoneNumberId,
      accessToken,
      to: params.to,
      type: mediaType,
      link: document.fileUrl,
      caption: document.description ?? document.name,
      filename: document.name,
    });

    return document;
  }
}
