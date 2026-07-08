import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { KnowledgeSourceType } from '@prisma/client';
import { KnowledgeBaseService } from './knowledge-base.service';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('knowledge-base')
@ApiBearerAuth()
@Controller('knowledge-base')
export class KnowledgeBaseController {
  constructor(private readonly knowledgeBaseService: KnowledgeBaseService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.knowledgeBaseService.list(user.companyId);
  }

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('sourceType') sourceType: KnowledgeSourceType,
    @Body('name') name?: string,
  ) {
    return this.knowledgeBaseService.ingest({
      companyId: user.companyId,
      name: name ?? file.originalname,
      sourceType,
      buffer: file.buffer,
    });
  }

  @Post('faq')
  addFaq(
    @CurrentUser() user: AuthenticatedUser,
    @Body('name') name: string,
    @Body('content') content: string,
  ) {
    return this.knowledgeBaseService.ingest({
      companyId: user.companyId,
      name,
      sourceType: KnowledgeSourceType.FAQ,
      buffer: Buffer.from(content, 'utf-8'),
    });
  }

  @Get('search')
  search(@CurrentUser() user: AuthenticatedUser, @Query('q') query: string) {
    return this.knowledgeBaseService.search(user.companyId, query);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.knowledgeBaseService.remove(user.companyId, id);
  }
}
