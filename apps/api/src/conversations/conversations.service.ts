import { Injectable, NotFoundException } from '@nestjs/common';
import { ConversationStage, MessageDirection, MessageSenderType, MessageType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappClientService } from '../whatsapp/whatsapp-client.service';
import { WhatsappNumbersService } from '../whatsapp/whatsapp-numbers.service';
import { FollowupsService } from '../followups/followups.service';
import { UpdateConversationDto } from './dto/update-conversation.dto';

@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsappClient: WhatsappClientService,
    private readonly numbersService: WhatsappNumbersService,
    private readonly followupsService: FollowupsService,
  ) {}

  async list(companyId: string, filters: { stage?: ConversationStage; assignedUserId?: string; search?: string }) {
    return this.prisma.conversation.findMany({
      where: {
        companyId,
        stage: filters.stage,
        assignedUserId: filters.assignedUserId,
        ...(filters.search
          ? { contact: { name: { contains: filters.search, mode: 'insensitive' } } }
          : {}),
      },
      include: {
        contact: true,
        assignedUser: { select: { id: true, name: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { lastMessageAt: 'desc' },
    });
  }

  async findOne(companyId: string, id: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id, companyId },
      include: {
        contact: true,
        assignedUser: { select: { id: true, name: true } },
        whatsappNumber: { select: { id: true, displayPhoneNumber: true } },
        messages: { orderBy: { createdAt: 'asc' } },
        notes: { orderBy: { createdAt: 'desc' } },
        scheduledFollowUps: { where: { status: 'PENDING' } },
      },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    return conversation;
  }

  async update(companyId: string, id: string, dto: UpdateConversationDto) {
    const result = await this.prisma.conversation.updateMany({ where: { id, companyId }, data: dto });
    if (result.count === 0) throw new NotFoundException('Conversation not found');
    if (dto.aiEnabled === false) {
      await this.followupsService.cancelPending(id);
    }
    return this.prisma.conversation.findUnique({ where: { id } });
  }

  async addNote(companyId: string, conversationId: string, authorUserId: string, body: string) {
    await this.assertOwnership(companyId, conversationId);
    return this.prisma.conversationNote.create({ data: { conversationId, authorUserId, body } });
  }

  /** Manual message sent by a human agent taking over the conversation. */
  async sendHumanMessage(companyId: string, conversationId: string, body: string) {
    const conversation = await this.assertOwnership(companyId, conversationId);
    const accessToken = await this.numbersService.getDecryptedToken(conversation.whatsappNumber.phoneNumberId);

    await this.whatsappClient.sendText({
      phoneNumberId: conversation.whatsappNumber.phoneNumberId,
      accessToken,
      to: conversation.contact.waId,
      body,
    });

    const message = await this.prisma.message.create({
      data: {
        conversationId,
        direction: MessageDirection.OUTBOUND,
        senderType: MessageSenderType.HUMAN_AGENT,
        type: MessageType.TEXT,
        content: body,
      },
    });

    await this.prisma.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: new Date() } });
    return message;
  }

  private async assertOwnership(companyId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, companyId },
      include: { contact: true, whatsappNumber: true },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    return conversation;
  }
}
