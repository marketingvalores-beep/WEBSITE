import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';

export interface SendTextParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  body: string;
  previewUrl?: boolean;
}

export interface SendTemplateParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  templateName: string;
  languageCode?: string;
  components?: Record<string, unknown>[];
}

export interface SendMediaParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  type: 'image' | 'document' | 'audio' | 'video' | 'sticker';
  link: string;
  caption?: string;
  filename?: string;
}

export interface SendLocationParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
}

/**
 * Thin, typed wrapper around the official Meta WhatsApp Cloud API (Graph API).
 * Deliberately has no knowledge of conversations/contacts/AI - just transport.
 */
@Injectable()
export class WhatsappClientService {
  private readonly logger = new Logger(WhatsappClientService.name);
  private readonly http: AxiosInstance;
  private readonly apiVersion: string;

  constructor(private readonly configService: ConfigService) {
    this.apiVersion = this.configService.get<string>('meta.apiVersion') ?? 'v21.0';
    this.http = axios.create({ baseURL: `https://graph.facebook.com/${this.apiVersion}` });
  }

  async sendText(params: SendTextParams) {
    return this.post(params.phoneNumberId, params.accessToken, {
      messaging_product: 'whatsapp',
      to: params.to,
      type: 'text',
      text: { body: params.body, preview_url: params.previewUrl ?? false },
    });
  }

  async sendTemplate(params: SendTemplateParams) {
    return this.post(params.phoneNumberId, params.accessToken, {
      messaging_product: 'whatsapp',
      to: params.to,
      type: 'template',
      template: {
        name: params.templateName,
        language: { code: params.languageCode ?? 'es' },
        components: params.components ?? [],
      },
    });
  }

  async sendMedia(params: SendMediaParams) {
    const mediaObject: Record<string, unknown> = { link: params.link };
    if (params.caption) mediaObject.caption = params.caption;
    if (params.filename && params.type === 'document') mediaObject.filename = params.filename;

    return this.post(params.phoneNumberId, params.accessToken, {
      messaging_product: 'whatsapp',
      to: params.to,
      type: params.type,
      [params.type]: mediaObject,
    });
  }

  async sendLocation(params: SendLocationParams) {
    return this.post(params.phoneNumberId, params.accessToken, {
      messaging_product: 'whatsapp',
      to: params.to,
      type: 'location',
      location: {
        latitude: params.latitude,
        longitude: params.longitude,
        name: params.name,
        address: params.address,
      },
    });
  }

  async markAsRead(phoneNumberId: string, accessToken: string, messageId: string) {
    return this.post(phoneNumberId, accessToken, {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    });
  }

  async getMediaUrl(mediaId: string, accessToken: string): Promise<string> {
    const { data } = await this.http.get(`/${mediaId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return data.url;
  }

  private async post(phoneNumberId: string, accessToken: string, payload: Record<string, unknown>) {
    try {
      const { data } = await this.http.post(`/${phoneNumberId}/messages`, payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      return data;
    } catch (error) {
      const details = axios.isAxiosError(error) ? error.response?.data : error;
      this.logger.error(`WhatsApp API call failed: ${JSON.stringify(details)}`);
      throw error;
    }
  }
}
