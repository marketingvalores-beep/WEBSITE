import { Injectable, NotFoundException } from '@nestjs/common';
import { ReminderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertReminderDto } from './dto/upsert-reminder.dto';

@Injectable()
export class RemindersService {
  constructor(private readonly prisma: PrismaService) {}

  create(companyId: string, userId: string, dto: UpsertReminderDto) {
    return this.prisma.reminder.create({
      data: { companyId, userId, title: dto.title, description: dto.description, dueAt: new Date(dto.dueAt), conversationId: dto.conversationId },
    });
  }

  list(companyId: string, userId?: string, status?: ReminderStatus) {
    return this.prisma.reminder.findMany({
      where: { companyId, userId, status },
      orderBy: { dueAt: 'asc' },
      include: { conversation: { include: { contact: true } } },
    });
  }

  async update(companyId: string, id: string, dto: Partial<UpsertReminderDto> & { status?: ReminderStatus }) {
    const result = await this.prisma.reminder.updateMany({
      where: { id, companyId },
      data: { ...dto, dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined },
    });
    if (result.count === 0) throw new NotFoundException('Reminder not found');
    return this.prisma.reminder.findUnique({ where: { id } });
  }

  remove(companyId: string, id: string) {
    return this.prisma.reminder.deleteMany({ where: { id, companyId } });
  }

  /** Reminders due in the next window, used to power in-app/agent notifications. */
  async findDueSoon(companyId: string, withinMinutes = 60) {
    return this.prisma.reminder.findMany({
      where: {
        companyId,
        status: ReminderStatus.PENDING,
        dueAt: { lte: new Date(Date.now() + withinMinutes * 60_000) },
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
  }
}
