import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { FollowUpStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FOLLOWUP_JOB, FOLLOWUP_QUEUE } from './followups.constants';

@Injectable()
export class FollowupsService {
  private readonly logger = new Logger(FollowupsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(FOLLOWUP_QUEUE) private readonly queue: Queue,
  ) {}

  /**
   * Cancels any pending follow-ups and (re)schedules the full configured
   * follow-up sequence anchored to "now" (typically called after every
   * inbound message, so the clock resets whenever the customer engages).
   */
  async rescheduleForConversation(companyId: string, conversationId: string) {
    await this.cancelPending(conversationId);

    const rules = await this.prisma.followUpRule.findMany({
      where: { companyId, active: true },
      orderBy: { order: 'asc' },
    });

    for (const rule of rules) {
      const runAt = new Date(Date.now() + rule.delayMinutes * 60_000);
      const scheduled = await this.prisma.scheduledFollowUp.create({
        data: { conversationId, ruleId: rule.id, runAt, status: FollowUpStatus.PENDING },
      });
      const job = await this.queue.add(
        FOLLOWUP_JOB,
        { scheduledFollowUpId: scheduled.id, conversationId },
        { delay: rule.delayMinutes * 60_000, jobId: scheduled.id },
      );
      await this.prisma.scheduledFollowUp.update({ where: { id: scheduled.id }, data: { jobId: job.id } });
    }

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { nextFollowUpAt: rules[0] ? new Date(Date.now() + rules[0].delayMinutes * 60_000) : null },
    });
  }

  /** Cancels all pending follow-ups, e.g. when the customer replies or the deal closes. */
  async cancelPending(conversationId: string) {
    const pending = await this.prisma.scheduledFollowUp.findMany({
      where: { conversationId, status: FollowUpStatus.PENDING },
    });
    for (const item of pending) {
      if (item.jobId) {
        const job = await this.queue.getJob(item.jobId);
        await job?.remove().catch(() => undefined);
      }
    }
    await this.prisma.scheduledFollowUp.updateMany({
      where: { conversationId, status: FollowUpStatus.PENDING },
      data: { status: FollowUpStatus.CANCELLED },
    });
  }
}
