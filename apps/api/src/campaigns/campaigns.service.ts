import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CampaignStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappClientService } from '../whatsapp/whatsapp-client.service';
import { WhatsappNumbersService } from '../whatsapp/whatsapp-numbers.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';

@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsappClient: WhatsappClientService,
    private readonly numbersService: WhatsappNumbersService,
  ) {}

  create(companyId: string, dto: CreateCampaignDto) {
    return this.prisma.campaign.create({
      data: {
        companyId,
        name: dto.name,
        templateName: dto.templateName,
        targetTags: dto.targetTags,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
        status: dto.scheduledAt ? CampaignStatus.SCHEDULED : CampaignStatus.DRAFT,
      },
    });
  }

  list(companyId: string) {
    return this.prisma.campaign.findMany({ where: { companyId }, orderBy: { createdAt: 'desc' } });
  }

  async launchNow(companyId: string, id: string) {
    const campaign = await this.prisma.campaign.findFirst({ where: { id, companyId } });
    if (!campaign) throw new NotFoundException('Campaign not found');
    return this.execute(campaign.id);
  }

  /** Called every minute by the scheduler to fire due campaigns. */
  async runDueCampaigns() {
    const due = await this.prisma.campaign.findMany({
      where: { status: CampaignStatus.SCHEDULED, scheduledAt: { lte: new Date() } },
    });
    for (const campaign of due) {
      await this.execute(campaign.id).catch((error) => this.logger.error(`Campaign ${campaign.id} failed`, error));
    }
  }

  private async execute(campaignId: string) {
    const campaign = await this.prisma.campaign.update({
      where: { id: campaignId },
      data: { status: CampaignStatus.RUNNING },
    });

    const [contacts, whatsappNumber] = await Promise.all([
      this.prisma.contact.findMany({
        where: { companyId: campaign.companyId, tags: { hasSome: campaign.targetTags } },
      }),
      this.prisma.whatsappNumber.findFirst({ where: { companyId: campaign.companyId } }),
    ]);

    if (!whatsappNumber) {
      await this.prisma.campaign.update({ where: { id: campaignId }, data: { status: CampaignStatus.FAILED } });
      return;
    }

    const accessToken = await this.numbersService.getDecryptedToken(whatsappNumber.phoneNumberId);
    let sentCount = 0;
    let failedCount = 0;

    for (const contact of contacts) {
      try {
        await this.whatsappClient.sendTemplate({
          phoneNumberId: whatsappNumber.phoneNumberId,
          accessToken,
          to: contact.waId,
          templateName: campaign.templateName,
        });
        sentCount += 1;
      } catch (error) {
        this.logger.warn(`Failed to send campaign message to ${contact.waId}: ${error}`);
        failedCount += 1;
      }
    }

    await this.prisma.campaign.update({
      where: { id: campaignId },
      data: { status: CampaignStatus.COMPLETED, sentCount, failedCount },
    });
  }
}
