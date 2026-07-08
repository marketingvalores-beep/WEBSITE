import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FollowUpRulesService } from './follow-up-rules.service';
import { UpsertFollowUpRuleDto } from './dto/upsert-rule.dto';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('follow-up-rules')
@ApiBearerAuth()
@Controller('follow-up-rules')
export class FollowUpRulesController {
  constructor(private readonly rulesService: FollowUpRulesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.rulesService.list(user.companyId);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpsertFollowUpRuleDto) {
    return this.rulesService.create(user.companyId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: Partial<UpsertFollowUpRuleDto>,
  ) {
    return this.rulesService.update(user.companyId, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.rulesService.remove(user.companyId, id);
  }
}
