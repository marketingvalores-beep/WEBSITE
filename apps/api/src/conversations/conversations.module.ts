import { Module } from '@nestjs/common';
import { WhatsappModule } from '../whatsapp/whatsapp.module';
import { ContactsModule } from '../contacts/contacts.module';
import { AiModule } from '../ai/ai.module';
import { DocumentsModule } from '../documents/documents.module';
import { FollowupsModule } from '../followups/followups.module';
import { ConversationsService } from './conversations.service';
import { ConversationsController } from './conversations.controller';
import { InboundMessageService } from './inbound-message.service';
import { WebhookController } from './webhook.controller';

@Module({
  imports: [WhatsappModule, ContactsModule, AiModule, DocumentsModule, FollowupsModule],
  controllers: [ConversationsController, WebhookController],
  providers: [ConversationsService, InboundMessageService],
  exports: [ConversationsService],
})
export class ConversationsModule {}
