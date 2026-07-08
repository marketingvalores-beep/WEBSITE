import { Controller, Get, Post, Query, Req, Res, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { createHmac, timingSafeEqual } from 'crypto';
import { Public } from '../common/decorators/public.decorator';
import { InboundMessageService } from './inbound-message.service';

@ApiExcludeController()
@Controller('webhooks/whatsapp')
export class WebhookController {
  constructor(
    private readonly configService: ConfigService,
    private readonly inboundMessageService: InboundMessageService,
  ) {}

  @Public()
  @Get()
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') verifyToken: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: Response,
  ) {
    const expected = this.configService.get<string>('meta.webhookVerifyToken');
    if (mode === 'subscribe' && verifyToken === expected) {
      res.status(HttpStatus.OK).send(challenge);
      return;
    }
    res.status(HttpStatus.FORBIDDEN).send('Verification failed');
  }

  @Public()
  @Post()
  async receive(@Req() req: Request, @Res() res: Response) {
    if (!this.isValidSignature(req)) {
      res.status(HttpStatus.UNAUTHORIZED).send('Invalid signature');
      return;
    }

    // Acknowledge immediately; Meta expects a fast 200 and will retry on timeouts/5xx.
    res.status(HttpStatus.OK).send('EVENT_RECEIVED');
    await this.inboundMessageService.handleWebhookPayload(req.body);
  }

  private isValidSignature(req: Request): boolean {
    const appSecret = this.configService.get<string>('meta.appSecret');
    if (!appSecret) return true; // signature verification disabled in local/dev setups

    const signatureHeader = req.headers['x-hub-signature-256'] as string | undefined;
    if (!signatureHeader) return false;

    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    if (!rawBody) return false;

    const expectedSignature = 'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex');
    const provided = Buffer.from(signatureHeader);
    const expected = Buffer.from(expectedSignature);
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  }
}
