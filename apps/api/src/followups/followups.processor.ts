import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { FollowUpStatus, MessageDirection, MessageSenderType, MessageType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappClientService } from '../whatsapp/whatsapp-client.service';
import { WhatsappNumbersService } from '../whatsapp/whatsapp-numbers.service';
import { AiService } from '../ai/ai.service';
import { FOLLOWUP_QUEUE } from './followups.constants';

@Processor(FOLLOWUP_QUEUE)
export class FollowupsProcessor extends WorkerHost {
  private readonly logger = new Logger(FollowupsProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsappClient: WhatsappClientService,
    private readonly numbersService: WhatsappNumbersService,
    private readonly aiService: AiService,
  ) {
    super();
  }

  async process(job: Job<{ scheduledFollowUpId: string; conversationId: string }>) {
    const { scheduledFollowUpId, conversationId } = job.data;

    const scheduled = await this.prisma.scheduledFollowUp.findUnique({ where: { id: scheduledFollowUpId } });
    if (!scheduled || scheduled.status !== FollowUpStatus.PENDING) {
      return; // already cancelled/sent (customer replied in the meantime)
    }

    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        contact: true,
        whatsappNumber: true,
        messages: { orderBy: { createdAt: 'desc' }, take: 6 },
      },
    });

    if (!conversation || !conversation.aiEnabled) {
      await this.markCancelled(scheduledFollowUpId);
      return;
    }

    const daysSinceContact = conversation.lastMessageAt
      ? Math.round((Date.now() - conversation.lastMessageAt.getTime()) / (1000 * 60 * 60 * 24))
      : 0;

    const text = await this.aiService.generateFollowUpMessage({
      contactName: conversation.contact.name ?? undefined,
      lastMessages: conversation.messages.map((m) => m.content ?? '').reverse(),
      daysSinceContact,
      stage: conversation.stage,
    });

    const accessToken = await this.numbersService.getDecryptedToken(conversation.whatsappNumber.phoneNumberId);
    await this.whatsappClient.sendText({
      phoneNumberId: conversation.whatsappNumber.phoneNumberId,
      accessToken,
      to: conversation.contact.waId,
      body: text,
    });

    await this.prisma.message.create({
      data: {
        conversationId,
        direction: MessageDirection.OUTBOUND,
        senderType: MessageSenderType.AI,
        type: MessageType.TEXT,
        content: text,
      },
    });

    await this.prisma.scheduledFollowUp.update({
      where: { id: scheduledFollowUpId },
      data: { status: FollowUpStatus.SENT, executedAt: new Date() },
    });

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    });
  }

  private async markCancelled(id: string) {
    await this.prisma.scheduledFollowUp.update({ where: { id }, data: { status: FollowUpStatus.CANCELLED } });
  }
}
