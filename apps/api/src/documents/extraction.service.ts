import { BadRequestException, Injectable } from '@nestjs/common';
import * as mammoth from 'mammoth';
// pdf-parse has no friendly default types; CommonJS import.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse = require('pdf-parse');

export const SUPPORTED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'text/plain',
];

@Injectable()
export class ExtractionService {
  /** Extracts plain text from PDF, DOCX, or TXT from the file buffer. */
  async extract(mimeType: string, buffer: Buffer): Promise<string> {
    switch (mimeType) {
      case 'application/pdf': {
        const parsed = await pdfParse(buffer);
        return this.normalize(parsed.text);
      }
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
        const { value } = await mammoth.extractRawText({ buffer });
        return this.normalize(value);
      }
      case 'text/plain':
        return this.normalize(buffer.toString('utf-8'));
      default:
        throw new BadRequestException(`Unsupported file type: ${mimeType}`);
    }
  }

  private normalize(text: string): string {
    return text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
}
