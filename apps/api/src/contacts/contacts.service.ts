import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertContactDto } from './dto/upsert-contact.dto';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async findOrCreateByWaId(companyId: string, waId: string, name?: string) {
    return this.prisma.contact.upsert({
      where: { companyId_waId: { companyId, waId } },
      create: { companyId, waId, name },
      update: name ? { name } : {},
    });
  }

  async list(companyId: string, search?: string, tag?: string) {
    return this.prisma.contact.findMany({
      where: {
        companyId,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { waId: { contains: search } },
                { email: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(tag ? { tags: { has: tag } } : {}),
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOne(companyId: string, id: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id, companyId },
      include: {
        conversations: {
          include: { messages: { orderBy: { createdAt: 'desc' }, take: 20 } },
        },
      },
    });
    if (!contact) throw new NotFoundException('Contact not found');
    return contact;
  }

  async update(companyId: string, id: string, dto: UpsertContactDto) {
    const result = await this.prisma.contact.updateMany({ where: { id, companyId }, data: dto });
    if (result.count === 0) throw new NotFoundException('Contact not found');
    return this.prisma.contact.findUnique({ where: { id } });
  }

  async remove(companyId: string, id: string) {
    return this.prisma.contact.deleteMany({ where: { id, companyId } });
  }
}
