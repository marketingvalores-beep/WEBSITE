import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { WhatsappModule } from '../whatsapp/whatsapp.module';
import { AiModule } from '../ai/ai.module';
import { createBullConnection } from '../common/utils/redis-connection.util';
import { FOLLOWUP_QUEUE } from './followups.constants';
import { FollowupsService } from './followups.service';
import { FollowupsProcessor } from './followups.processor';
import { FollowUpRulesService } from './follow-up-rules.service';
import { FollowUpRulesController } from './followups.controller';

@Module({
  imports: [
    WhatsappModule,
    AiModule,
    BullModule.registerQueueAsync({
      name: FOLLOWUP_QUEUE,
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        connection: createBullConnection(config),
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [FollowUpRulesController],
  providers: [FollowupsService, FollowupsProcessor, FollowUpRulesService],
  exports: [FollowupsService, FollowUpRulesService],
})
export class FollowupsModule {}
