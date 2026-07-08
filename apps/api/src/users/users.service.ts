import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { InviteUserDto } from './dto/invite-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(companyId: string) {
    return this.prisma.user.findMany({
      where: { companyId },
      select: { id: true, email: true, name: true, role: true, isActive: true, twoFactorEnabled: true, createdAt: true },
    });
  }

  async invite(companyId: string, dto: InviteUserDto) {
    const existing = await this.prisma.user.findFirst({ where: { email: dto.email } });
    if (existing) throw new ConflictException('A user with this email already exists');

    const passwordHash = await bcrypt.hash(dto.temporaryPassword, 12);
    return this.prisma.user.create({
      data: { companyId, email: dto.email, name: dto.name, passwordHash, role: dto.role },
      select: { id: true, email: true, name: true, role: true },
    });
  }

  async updateRole(companyId: string, userId: string, role: UserRole) {
    const result = await this.prisma.user.updateMany({ where: { id: userId, companyId }, data: { role } });
    if (result.count === 0) throw new NotFoundException('User not found');
    return this.prisma.user.findUnique({ where: { id: userId } });
  }

  async deactivate(companyId: string, userId: string) {
    const result = await this.prisma.user.updateMany({ where: { id: userId, companyId }, data: { isActive: false } });
    if (result.count === 0) throw new NotFoundException('User not found');
    return { success: true };
  }
}
