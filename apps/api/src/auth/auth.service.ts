import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as speakeasy from 'speakeasy';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UserRole } from '@prisma/client';

const SALT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findFirst({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const company = await this.prisma.company.create({
      data: {
        name: dto.companyName,
        users: {
          create: {
            email: dto.email,
            passwordHash,
            name: dto.name,
            role: UserRole.OWNER,
          },
        },
        followUpRules: {
          create: [
            { name: 'Recordatorio rapido', delayMinutes: 60, order: 1 },
            { name: 'Seguimiento del dia siguiente', delayMinutes: 60 * 24, order: 2 },
            { name: 'Seguimiento a los 3 dias', delayMinutes: 60 * 24 * 3, order: 3 },
            { name: 'Seguimiento semanal', delayMinutes: 60 * 24 * 7, order: 4 },
            { name: 'Ultimo seguimiento', delayMinutes: 60 * 24 * 15, order: 5 },
          ],
        },
      },
      include: { users: true },
    });

    const user = company.users[0];
    return this.buildAuthResponse(user.id, company.id, user.email, user.role);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findFirst({ where: { email: dto.email } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.twoFactorEnabled) {
      if (!dto.twoFactorToken) {
        throw new UnauthorizedException('Two-factor authentication token required');
      }
      const verified = speakeasy.totp.verify({
        secret: user.twoFactorSecret ?? '',
        encoding: 'base32',
        token: dto.twoFactorToken,
        window: 1,
      });
      if (!verified) {
        throw new UnauthorizedException('Invalid two-factor authentication token');
      }
    }

    return this.buildAuthResponse(user.id, user.companyId, user.email, user.role);
  }

  async generateTwoFactorSecret(userId: string) {
    const secret = speakeasy.generateSecret({ name: 'WhatsApp CRM' });
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecret: secret.base32 },
    });
    return { otpauthUrl: secret.otpauth_url, base32: secret.base32 };
  }

  async enableTwoFactor(userId: string, token: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const verified = speakeasy.totp.verify({
      secret: user.twoFactorSecret ?? '',
      encoding: 'base32',
      token,
      window: 1,
    });
    if (!verified) {
      throw new UnauthorizedException('Invalid two-factor authentication token');
    }
    await this.prisma.user.update({ where: { id: userId }, data: { twoFactorEnabled: true } });
    return { enabled: true };
  }

  private buildAuthResponse(userId: string, companyId: string, email: string, role: UserRole) {
    const payload = { userId, companyId, email, role };
    return {
      accessToken: this.jwtService.sign(payload),
      user: payload,
    };
  }
}
