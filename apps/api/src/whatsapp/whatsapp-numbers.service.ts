import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { WhatsappNumberStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionUtil } from '../common/utils/encryption.util';
import { ConnectNumberDto } from './dto/connect-number.dto';

@Injectable()
export class WhatsappNumbersService {
  private readonly encryption: EncryptionUtil;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.encryption = new EncryptionUtil(this.configService.get<string>('encryption.key')!);
  }

  async connect(companyId: string, dto: ConnectNumberDto) {
    return this.prisma.whatsappNumber.upsert({
      where: { phoneNumberId: dto.phoneNumberId },
      create: {
        companyId,
        phoneNumberId: dto.phoneNumberId,
        wabaId: dto.wabaId,
        displayPhoneNumber: dto.displayPhoneNumber,
        accessTokenEnc: this.encryption.encrypt(dto.accessToken),
        webhookVerifyToken: randomBytes(16).toString('hex'),
        status: WhatsappNumberStatus.CONNECTED,
      },
      update: {
        wabaId: dto.wabaId,
        displayPhoneNumber: dto.displayPhoneNumber,
        accessTokenEnc: this.encryption.encrypt(dto.accessToken),
        status: WhatsappNumberStatus.CONNECTED,
      },
    });
  }

  async list(companyId: string) {
    const numbers = await this.prisma.whatsappNumber.findMany({ where: { companyId } });
    return numbers.map(({ accessTokenEnc, ...rest }) => rest);
  }

  async remove(companyId: string, id: string) {
    return this.prisma.whatsappNumber.deleteMany({ where: { id, companyId } });
  }

  async getDecryptedToken(phoneNumberId: string): Promise<string> {
    const number = await this.prisma.whatsappNumber.findUniqueOrThrow({ where: { phoneNumberId } });
    return this.encryption.decrypt(number.accessTokenEnc);
  }

  async findByPhoneNumberId(phoneNumberId: string) {
    return this.prisma.whatsappNumber.findUnique({ where: { phoneNumberId } });
  }
}
