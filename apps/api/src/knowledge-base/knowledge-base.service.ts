import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { KnowledgeDocumentStatus, KnowledgeSourceType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { chunkText, extractText } from './utils/text-extractor.util';

@Injectable()
export class KnowledgeBaseService {
  private readonly logger = new Logger(KnowledgeBaseService.name);
  private readonly openai: OpenAI;
  private readonly embeddingModel: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.openai = new OpenAI({ apiKey: this.configService.get<string>('openai.apiKey') });
    this.embeddingModel = this.configService.get<string>('openai.embeddingModel')!;
  }

  async list(companyId: string) {
    return this.prisma.knowledgeBaseDocument.findMany({
      where: { companyId },
      include: { _count: { select: { chunks: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async remove(companyId: string, id: string) {
    return this.prisma.knowledgeBaseDocument.deleteMany({ where: { id, companyId } });
  }

  /**
   * Ingests an uploaded file (or raw text/FAQ entry): extracts text, splits it
   * into chunks, embeds each chunk with OpenAI and stores the vectors so the
   * AI module can do retrieval-augmented generation scoped to this company.
   */
  async ingest(params: {
    companyId: string;
    name: string;
    sourceType: KnowledgeSourceType;
    buffer: Buffer;
  }) {
    const document = await this.prisma.knowledgeBaseDocument.create({
      data: {
        companyId: params.companyId,
        name: params.name,
        sourceType: params.sourceType,
        status: KnowledgeDocumentStatus.PROCESSING,
      },
    });

    this.processDocument(document.id, params.buffer, params.sourceType).catch((error) => {
      this.logger.error(`Failed to process knowledge document ${document.id}`, error);
    });

    return document;
  }

  private async processDocument(documentId: string, buffer: Buffer, sourceType: KnowledgeSourceType) {
    try {
      const text = await extractText(buffer, sourceType);
      const chunks = chunkText(text);

      if (chunks.length === 0) {
        await this.prisma.knowledgeBaseDocument.update({
          where: { id: documentId },
          data: { status: KnowledgeDocumentStatus.FAILED, errorMessage: 'No extractable text found' },
        });
        return;
      }

      for (const content of chunks) {
        const embedding = await this.embed(content);
        const chunk = await this.prisma.knowledgeChunk.create({
          data: { documentId, content, tokenCount: Math.ceil(content.length / 4) },
        });
        await this.prisma.$executeRawUnsafe(
          `UPDATE knowledge_chunks SET embedding = $1::vector WHERE id = $2`,
          `[${embedding.join(',')}]`,
          chunk.id,
        );
      }

      await this.prisma.knowledgeBaseDocument.update({
        where: { id: documentId },
        data: { status: KnowledgeDocumentStatus.READY },
      });
    } catch (error) {
      await this.prisma.knowledgeBaseDocument.update({
        where: { id: documentId },
        data: {
          status: KnowledgeDocumentStatus.FAILED,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    }
  }

  private async embed(text: string): Promise<number[]> {
    const response = await this.openai.embeddings.create({ model: this.embeddingModel, input: text });
    return response.data[0].embedding;
  }

  /**
   * Retrieval step of the RAG pipeline: embeds the query and returns the
   * closest chunks (by cosine distance) scoped to the requesting company.
   */
  async search(companyId: string, query: string, limit = 5) {
    const embedding = await this.embed(query);
    return this.prisma.similaritySearch({ companyId, embedding, limit });
  }

  async getDocumentOrThrow(companyId: string, id: string) {
    const doc = await this.prisma.knowledgeBaseDocument.findFirst({ where: { id, companyId } });
    if (!doc) throw new NotFoundException('Knowledge base document not found');
    return doc;
  }
}
