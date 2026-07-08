import { Module } from '@nestjs/common';
import { WhatsappClientService } from './whatsapp-client.service';
import { WhatsappNumbersService } from './whatsapp-numbers.service';
import { WhatsappNumbersController } from './whatsapp-numbers.controller';

@Module({
  controllers: [WhatsappNumbersController],
  providers: [WhatsappClientService, WhatsappNumbersService],
  exports: [WhatsappClientService, WhatsappNumbersService],
})
export class WhatsappModule {}
