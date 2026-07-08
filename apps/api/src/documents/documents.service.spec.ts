import { Test } from '@nestjs/testing';
import { DocumentsService } from './documents.service';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappClientService } from '../whatsapp/whatsapp-client.service';
import { WhatsappNumbersService } from '../whatsapp/whatsapp-numbers.service';

describe('DocumentsService', () => {
  let service: DocumentsService;
  let prisma: { document: any };
  let whatsappClient: { sendMedia: jest.Mock };
  let numbersService: { getDecryptedToken: jest.Mock };

  beforeEach(async () => {
    prisma = { document: { findMany: jest.fn(), findFirst: jest.fn() } };
    whatsappClient = { sendMedia: jest.fn() };
    numbersService = { getDecryptedToken: jest.fn().mockResolvedValue('decrypted-token') };

    const moduleRef = await Test.createTestingModule({
      providers: [
        DocumentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: WhatsappClientService, useValue: whatsappClient },
        { provide: WhatsappNumbersService, useValue: numbersService },
      ],
    }).compile();

    service = moduleRef.get(DocumentsService);
  });

  describe('findByKeywordMatch', () => {
    it('returns the document whose trigger keyword appears in the message', async () => {
      prisma.document.findMany.mockResolvedValue([
        { id: 'doc-1', triggerKeywords: ['catalogo', 'precios'] },
        { id: 'doc-2', triggerKeywords: ['brochure'] },
      ]);

      const match = await service.findByKeywordMatch('company-1', 'Me pasas el catalogo de productos?');
      expect(match?.id).toBe('doc-1');
    });

    it('returns undefined when no keyword matches', async () => {
      prisma.document.findMany.mockResolvedValue([{ id: 'doc-1', triggerKeywords: ['catalogo'] }]);

      const match = await service.findByKeywordMatch('company-1', 'Hola, como estas?');
      expect(match).toBeUndefined();
    });
  });

  describe('sendDocumentToConversation', () => {
    it('sends the stored document as WhatsApp media using the decrypted token', async () => {
      prisma.document.findFirst.mockResolvedValue({
        id: 'doc-1',
        companyId: 'company-1',
        type: 'pdf',
        fileUrl: 'https://example.com/file.pdf',
        name: 'Catalogo',
        description: 'Catalogo 2026',
      });

      await service.sendDocumentToConversation({
        companyId: 'company-1',
        documentId: 'doc-1',
        to: '5491112345678',
        phoneNumberId: 'phone-id-1',
      });

      expect(whatsappClient.sendMedia).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'document', link: 'https://example.com/file.pdf', to: '5491112345678' }),
      );
    });
  });
});
