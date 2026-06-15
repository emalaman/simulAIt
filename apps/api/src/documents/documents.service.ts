import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ExtractionService, SUPPORTED_MIME_TYPES } from './extraction.service';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly extraction: ExtractionService,
  ) {}

  async upload(userId: string, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file provided');
    if (!SUPPORTED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        'Invalid format. Accepted: PDF, DOCX, TXT.',
      );
    }

    const storageKey = await this.storage.save(
      userId,
      file.originalname,
      file.buffer,
    );

    // Synchronous extraction is acceptable here (fast); the slow part is the AI
    // worker. For very large files, move this step into the queue as well.
    let extractedText = '';
    let extractStatus: 'extracted' | 'failed' = 'extracted';
    try {
      extractedText = await this.extraction.extract(file.mimetype, file.buffer);
    } catch {
      extractStatus = 'failed';
    }

    return this.prisma.document.create({
      data: {
        userId,
        filename: file.originalname,
        storageKey,
        mimeType: file.mimetype,
        sizeBytes: BigInt(file.size),
        extractStatus,
        extractedText: extractStatus === 'extracted' ? extractedText : null,
        charCount: extractedText.length,
      },
      select: {
        id: true,
        filename: true,
        mimeType: true,
        extractStatus: true,
        charCount: true,
        createdAt: true,
      },
    });
  }

  async list(userId: string) {
    return this.prisma.document.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        filename: true,
        mimeType: true,
        extractStatus: true,
        charCount: true,
        createdAt: true,
      },
    });
  }

  async getOwned(userId: string, documentId: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, userId },
    });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }
}
