import { Injectable, Logger } from '@nestjs/common';
import {
  ConversationStage,
  MessageDirection,
  MessageSenderType,
  MessageType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappClientService } from '../whatsapp/whatsapp-client.service';
import { WhatsappNumbersService } from '../whatsapp/whatsapp-numbers.service';
import { ContactsService } from '../contacts/contacts.service';
import { AiService } from '../ai/ai.service';
import { DocumentsService } from '../documents/documents.service';
import { FollowupsService } from '../followups/followups.service';

const INBOUND_TYPE_MAP: Record<string, MessageType> = {
  text: MessageType.TEXT,
  image: MessageType.IMAGE,
  document: MessageType.DOCUMENT,
  audio: MessageType.AUDIO,
  video: MessageType.VIDEO,
  location: MessageType.LOCATION,
  sticker: MessageType.STICKER,
  contacts: MessageType.CONTACTS,
  interactive: MessageType.INTERACTIVE,
};

@Injectable()
export class InboundMessageService {
  private readonly logger = new Logger(InboundMessageService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsappClient: WhatsappClientService,
    private readonly numbersService: WhatsappNumbersService,
    private readonly contactsService: ContactsService,
    private readonly aiService: AiService,
    private readonly documentsService: DocumentsService,
    private readonly followupsService: FollowupsService,
  ) {}

  /** Entry point called by the webhook controller for every Meta payload received. */
  async handleWebhookPayload(payload: any): Promise<void> {
    const entries = payload?.entry ?? [];
    for (const entry of entries) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        if (value?.messages?.length) {
          for (const message of value.messages) {
            await this.processInboundMessage(value.metadata.phone_number_id, value.contacts?.[0], message).catch(
              (error) => this.logger.error(`Failed to process inbound message: ${error}`, error?.stack),
            );
          }
        }
        if (value?.statuses?.length) {
          for (const status of value.statuses) {
            await this.updateMessageStatus(status).catch((error) =>
              this.logger.error(`Failed to update message status: ${error}`),
            );
          }
        }
      }
    }
  }

  private async processInboundMessage(phoneNumberId: string, waContact: any, message: any) {
    const whatsappNumber = await this.numbersService.findByPhoneNumberId(phoneNumberId);
    if (!whatsappNumber) {
      this.logger.warn(`Received message for unknown phone_number_id ${phoneNumberId}`);
      return;
    }

    const contact = await this.contactsService.findOrCreateByWaId(
      whatsappNumber.companyId,
      message.from,
      waContact?.profile?.name,
    );

    const conversation = await this.findOrCreateConversation(whatsappNumber.companyId, whatsappNumber.id, contact.id);

    const type = INBOUND_TYPE_MAP[message.type] ?? MessageType.TEXT;
    const content = this.extractTextContent(message);
    const mediaId = message[message.type]?.id;

    await this.prisma.message.create({
      data: {
        conversationId: conversation.id,
        direction: MessageDirection.INBOUND,
        senderType: MessageSenderType.CONTACT,
        type,
        content,
        mediaId,
        whatsappMessageId: message.id,
        metadata: message,
      },
    });

    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() },
    });

    const accessToken = await this.numbersService.getDecryptedToken(phoneNumberId);
    await this.whatsappClient.markAsRead(phoneNumberId, accessToken, message.id).catch(() => undefined);

    if (!conversation.aiEnabled || type !== MessageType.TEXT || !content) {
      // Non-text inputs and human-handled conversations still reset the follow-up clock.
      await this.followupsService.rescheduleForConversation(whatsappNumber.companyId, conversation.id);
      return;
    }

    await this.generateAndSendAiReply({
      companyId: whatsappNumber.companyId,
      conversationId: conversation.id,
      phoneNumberId,
      accessToken,
      to: contact.waId,
      contactName: contact.name ?? undefined,
      latestMessage: content,
    });

    await this.followupsService.rescheduleForConversation(whatsappNumber.companyId, conversation.id);
  }

  private async generateAndSendAiReply(params: {
    companyId: string;
    conversationId: string;
    phoneNumberId: string;
    accessToken: string;
    to: string;
    contactName?: string;
    latestMessage: string;
  }) {
    const history = await this.prisma.message.findMany({
      where: { conversationId: params.conversationId },
      orderBy: { createdAt: 'desc' },
      take: 12,
    });

    const conversation = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: params.conversationId },
    });

    const aiResult = await this.aiService.generateReply({
      companyId: params.companyId,
      contactName: params.contactName,
      currentStage: conversation.stage,
      latestMessage: params.latestMessage,
      history: history
        .reverse()
        .filter((m) => m.content)
        .map((m) => ({
          role: m.senderType === MessageSenderType.CONTACT ? 'user' : 'assistant',
          content: m.content!,
        })),
    });

    await this.whatsappClient.sendText({
      phoneNumberId: params.phoneNumberId,
      accessToken: params.accessToken,
      to: params.to,
      body: aiResult.replyText,
    });

    await this.prisma.message.create({
      data: {
        conversationId: params.conversationId,
        direction: MessageDirection.OUTBOUND,
        senderType: MessageSenderType.AI,
        type: MessageType.TEXT,
        content: aiResult.replyText,
      },
    });

    for (const action of aiResult.actions) {
      await this.applyAiAction(params, action);
    }
  }

  private async applyAiAction(
    params: { companyId: string; conversationId: string; phoneNumberId: string; accessToken: string; to: string },
    action: { type: string; [key: string]: unknown },
  ) {
    switch (action.type) {
      case 'send_document': {
        const document = await this.documentsService.findByKeywordMatch(
          params.companyId,
          String(action.keywords ?? ''),
        );
        if (document) {
          await this.documentsService.sendDocumentToConversation({
            companyId: params.companyId,
            documentId: document.id,
            to: params.to,
            phoneNumberId: params.phoneNumberId,
          });
        }
        break;
      }
      case 'escalate_to_human': {
        await this.prisma.conversation.update({
          where: { id: params.conversationId },
          data: { aiEnabled: false, aiHandoffReason: String(action.reason ?? '') },
        });
        await this.followupsService.cancelPending(params.conversationId);
        break;
      }
      case 'update_funnel_stage': {
        const stage = action.stage as ConversationStage;
        if (Object.values(ConversationStage).includes(stage)) {
          await this.prisma.conversation.update({ where: { id: params.conversationId }, data: { stage } });
        }
        break;
      }
      case 'schedule_followup':
        // Follow-up scheduling is refreshed unconditionally after every inbound message.
        break;
      default:
        break;
    }
  }

  private async findOrCreateConversation(companyId: string, whatsappNumberId: string, contactId: string) {
    const existing = await this.prisma.conversation.findFirst({
      where: { companyId, contactId, whatsappNumberId },
    });
    if (existing) return existing;
    return this.prisma.conversation.create({
      data: { companyId, contactId, whatsappNumberId, stage: ConversationStage.NEW_LEAD },
    });
  }

  private extractTextContent(message: any): string | null {
    if (message.type === 'text') return message.text?.body ?? null;
    if (message.type === 'interactive') {
      return message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title ?? null;
    }
    if (message.type === 'location') return `Ubicacion compartida: ${message.location?.latitude}, ${message.location?.longitude}`;
    return message[message.type]?.caption ?? null;
  }

  private async updateMessageStatus(status: any) {
    await this.prisma.message.updateMany({
      where: { whatsappMessageId: status.id },
      data: { status: this.mapStatus(status.status) },
    });
  }

  private mapStatus(status: string) {
    switch (status) {
      case 'sent':
        return 'SENT' as const;
      case 'delivered':
        return 'DELIVERED' as const;
      case 'read':
        return 'READ' as const;
      case 'failed':
        return 'FAILED' as const;
      default:
        return 'QUEUED' as const;
    }
  }
}
