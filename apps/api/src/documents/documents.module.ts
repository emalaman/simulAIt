import { Module } from '@nestjs/common';
import { DocumentsService } from './documents.service';
import { DocumentsController } from './documents.controller';
import { ExtractionService } from './extraction.service';
import { StorageService } from '../storage/storage.service';

@Module({
  controllers: [DocumentsController],
  providers: [DocumentsService, ExtractionService, StorageService],
  exports: [DocumentsService],
})
export class DocumentsModule {}
