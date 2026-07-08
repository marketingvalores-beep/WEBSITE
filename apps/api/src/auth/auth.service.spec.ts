import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let authService: AuthService;
  let prisma: { user: any; company: any };

  beforeEach(async () => {
    prisma = {
      user: { findFirst: jest.fn(), findUniqueOrThrow: jest.fn(), update: jest.fn() },
      company: { create: jest.fn() },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: { sign: jest.fn().mockReturnValue('signed.jwt.token') } },
      ],
    }).compile();

    authService = moduleRef.get(AuthService);
  });

  describe('register', () => {
    it('throws a conflict when the email is already taken', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'existing-user' });

      await expect(
        authService.register({ companyName: 'Acme', email: 'taken@acme.com', password: 'password123', name: 'Jane' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('creates a company with an OWNER user and returns a signed token', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.company.create.mockResolvedValue({
        id: 'company-1',
        users: [{ id: 'user-1', email: 'owner@acme.com', role: 'OWNER' }],
      });

      const result = await authService.register({
        companyName: 'Acme',
        email: 'owner@acme.com',
        password: 'password123',
        name: 'Jane',
      });

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.user).toMatchObject({ userId: 'user-1', companyId: 'company-1', email: 'owner@acme.com' });
    });
  });

  describe('login', () => {
    it('rejects invalid credentials', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(
        authService.login({ email: 'nobody@acme.com', password: 'wrong' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects a wrong password', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 4);
      prisma.user.findFirst.mockResolvedValue({
        id: 'user-1',
        companyId: 'company-1',
        email: 'owner@acme.com',
        passwordHash,
        isActive: true,
        twoFactorEnabled: false,
        role: 'OWNER',
      });

      await expect(
        authService.login({ email: 'owner@acme.com', password: 'wrong-password' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('returns a signed token for valid credentials', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 4);
      prisma.user.findFirst.mockResolvedValue({
        id: 'user-1',
        companyId: 'company-1',
        email: 'owner@acme.com',
        passwordHash,
        isActive: true,
        twoFactorEnabled: false,
        role: 'OWNER',
      });

      const result = await authService.login({ email: 'owner@acme.com', password: 'correct-password' });
      expect(result.accessToken).toBe('signed.jwt.token');
    });
  });
});
