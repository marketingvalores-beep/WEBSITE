import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AiService } from './ai.service';

@ApiTags('ai')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('suggest-reply')
  suggestReply(@Body('context') context: string, @Body('instruction') instruction: string) {
    return this.aiService.suggestReply(context, instruction).then((text) => ({ text }));
  }
}
