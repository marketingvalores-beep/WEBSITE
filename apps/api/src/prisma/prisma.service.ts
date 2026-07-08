import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Connected to PostgreSQL via Prisma');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Raw pgvector cosine-similarity search. Prisma has no first-class vector
   * query builder, so nearest-neighbour lookups go through $queryRaw.
   */
  async similaritySearch(params: {
    companyId: string;
    embedding: number[];
    limit?: number;
  }): Promise<Array<{ id: string; documentId: string; content: string; distance: number }>> {
    const { companyId, embedding, limit = 5 } = params;
    const vectorLiteral = `[${embedding.join(',')}]`;
    return this.$queryRawUnsafe(
      `
      SELECT kc.id, kc."documentId", kc.content, kc.embedding <=> $1::vector AS distance
      FROM knowledge_chunks kc
      INNER JOIN knowledge_base_documents kbd ON kbd.id = kc."documentId"
      WHERE kbd."companyId" = $2 AND kbd.status = 'READY' AND kc.embedding IS NOT NULL
      ORDER BY kc.embedding <=> $1::vector
      LIMIT $3
      `,
      vectorLiteral,
      companyId,
      limit,
    );
  }
}
