import { Global, INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import * as bcrypt from 'bcrypt';
import { AuthModule } from '../src/auth/auth.module';
import { PrismaService } from '../src/prisma/prisma.service';
import configuration from '../src/common/config/configuration';

describe('Auth flow (e2e)', () => {
  let app: INestApplication;
  const users: any[] = [];

  const prismaStub = {
    user: {
      findFirst: jest.fn(async ({ where }: any) => users.find((u) => u.email === where.email) ?? null),
    },
    company: {
      create: jest.fn(async ({ data }: any) => {
        const user = {
          id: `user-${users.length + 1}`,
          email: data.users.create.email,
          passwordHash: data.users.create.passwordHash,
          name: data.users.create.name,
          role: data.users.create.role,
          isActive: true,
          twoFactorEnabled: false,
        };
        users.push(user);
        return { id: 'company-1', users: [user] };
      }),
    },
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';

    @Global()
    @Module({ providers: [{ provide: PrismaService, useValue: prismaStub }], exports: [PrismaService] })
    class TestPrismaModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, load: [configuration] }), TestPrismaModule, AuthModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers a new company/owner and returns a JWT', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ companyName: 'Acme', email: 'owner@acme.com', password: 'password123', name: 'Jane Owner' })
      .expect(201);

    expect(response.body.accessToken).toBeDefined();
    expect(response.body.user.email).toBe('owner@acme.com');
  });

  it('rejects registration payloads missing required fields', async () => {
    await request(app.getHttpServer()).post('/auth/register').send({ email: 'incomplete@acme.com' }).expect(400);
  });

  it('logs in with valid credentials', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    users.push({
      id: 'user-existing',
      email: 'existing@acme.com',
      passwordHash,
      isActive: true,
      twoFactorEnabled: false,
      role: 'AGENT',
      companyId: 'company-1',
    });

    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'existing@acme.com', password: 'correct-password' })
      .expect(201);

    expect(response.body.accessToken).toBeDefined();
  });

  it('rejects login with wrong password', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'existing@acme.com', password: 'wrong-password' })
      .expect(401);
  });
});
