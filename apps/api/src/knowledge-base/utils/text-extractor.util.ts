import pdfParse from 'pdf-parse';
import * as mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { KnowledgeSourceType } from '@prisma/client';

export async function extractText(buffer: Buffer, sourceType: KnowledgeSourceType): Promise<string> {
  switch (sourceType) {
    case KnowledgeSourceType.PDF: {
      const result = await pdfParse(buffer);
      return result.text;
    }
    case KnowledgeSourceType.DOCX: {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    }
    case KnowledgeSourceType.XLSX: {
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      return workbook.SheetNames.map((sheetName) => {
        const sheet = workbook.Sheets[sheetName];
        return `# ${sheetName}\n${XLSX.utils.sheet_to_csv(sheet)}`;
      }).join('\n\n');
    }
    case KnowledgeSourceType.TEXT:
    case KnowledgeSourceType.FAQ:
    default:
      return buffer.toString('utf-8');
  }
}

/**
 * Splits raw text into overlapping chunks sized for embedding models.
 * Chunking by characters (not tokens) is a pragmatic approximation that
 * avoids pulling in a tokenizer dependency; ~4 chars/token for English/Spanish.
 */
export function chunkText(text: string, chunkSize = 1200, overlap = 150): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    const end = Math.min(start + chunkSize, cleaned.length);
    chunks.push(cleaned.slice(start, end));
    start += chunkSize - overlap;
  }
  return chunks;
}
