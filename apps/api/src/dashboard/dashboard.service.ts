import { Injectable } from '@nestjs/common';
import { ConversationStage, MessageSenderType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(companyId: string, days = 30) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [totalMessages, aiMessages, humanMessages, totalConversations, stageBreakdown, wonDeals, avgResponseSeconds, dailyVolume] =
      await Promise.all([
        this.prisma.message.count({ where: { conversation: { companyId }, createdAt: { gte: since } } }),
        this.prisma.message.count({
          where: { conversation: { companyId }, senderType: MessageSenderType.AI, createdAt: { gte: since } },
        }),
        this.prisma.message.count({
          where: { conversation: { companyId }, senderType: MessageSenderType.HUMAN_AGENT, createdAt: { gte: since } },
        }),
        this.prisma.conversation.count({ where: { companyId, createdAt: { gte: since } } }),
        this.prisma.conversation.groupBy({
          by: ['stage'],
          where: { companyId },
          _count: { _all: true },
        }),
        this.prisma.conversation.aggregate({
          where: { companyId, stage: ConversationStage.WON },
          _sum: { estimatedDealValue: true },
          _count: { _all: true },
        }),
        this.computeAverageResponseSeconds(companyId, since),
        this.getDailyMessageVolume(companyId, since),
      ]);

    const wonCount = stageBreakdown.find((s) => s.stage === ConversationStage.WON)?._count._all ?? 0;
    const lostCount = stageBreakdown.find((s) => s.stage === ConversationStage.LOST)?._count._all ?? 0;
    const conversionRate = totalConversations > 0 ? Math.round((wonCount / totalConversations) * 1000) / 10 : 0;

    return {
      totalMessages,
      aiMessages,
      humanMessages,
      totalConversations,
      avgResponseTimeSeconds: avgResponseSeconds,
      conversionRate,
      wonDealsCount: wonDeals._count._all,
      estimatedRevenue: wonDeals._sum.estimatedDealValue ?? 0,
      lostCount,
      funnel: stageBreakdown.map((s) => ({ stage: s.stage, count: s._count._all })),
      dailyVolume,
    };
  }

  private async computeAverageResponseSeconds(companyId: string, since: Date): Promise<number> {
    const rows = await this.prisma.$queryRaw<Array<{ avg_seconds: number | null }>>`
      SELECT AVG(EXTRACT(EPOCH FROM (reply."createdAt" - inbound."createdAt"))) AS avg_seconds
      FROM messages inbound
      JOIN conversations c ON c.id = inbound."conversationId"
      JOIN LATERAL (
        SELECT m2."createdAt" FROM messages m2
        WHERE m2."conversationId" = inbound."conversationId"
          AND m2.direction = 'OUTBOUND'
          AND m2."createdAt" > inbound."createdAt"
        ORDER BY m2."createdAt" ASC
        LIMIT 1
      ) reply ON true
      WHERE c."companyId" = ${companyId}
        AND inbound.direction = 'INBOUND'
        AND inbound."createdAt" >= ${since}
    `;
    return Math.round(rows[0]?.avg_seconds ?? 0);
  }

  private async getDailyMessageVolume(companyId: string, since: Date) {
    const rows = await this.prisma.$queryRaw<Array<{ day: Date; count: bigint }>>`
      SELECT date_trunc('day', m."createdAt") AS day, COUNT(*)::bigint AS count
      FROM messages m
      JOIN conversations c ON c.id = m."conversationId"
      WHERE c."companyId" = ${companyId} AND m."createdAt" >= ${since}
      GROUP BY 1
      ORDER BY 1 ASC
    `;
    return rows.map((r) => ({ day: r.day, count: Number(r.count) }));
  }
}
