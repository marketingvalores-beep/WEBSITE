import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertFollowUpRuleDto } from './dto/upsert-rule.dto';

@Injectable()
export class FollowUpRulesService {
  constructor(private readonly prisma: PrismaService) {}

  list(companyId: string) {
    return this.prisma.followUpRule.findMany({ where: { companyId }, orderBy: { order: 'asc' } });
  }

  create(companyId: string, dto: UpsertFollowUpRuleDto) {
    return this.prisma.followUpRule.create({ data: { companyId, ...dto } });
  }

  update(companyId: string, id: string, dto: Partial<UpsertFollowUpRuleDto>) {
    return this.prisma.followUpRule.updateMany({ where: { id, companyId }, data: dto });
  }

  remove(companyId: string, id: string) {
    return this.prisma.followUpRule.deleteMany({ where: { id, companyId } });
  }
}
