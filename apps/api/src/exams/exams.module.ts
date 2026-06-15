import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ExamsService } from './exams.service';
import { ExamsController } from './exams.controller';
import { ExamProcessor } from './exam.processor';
import { EXAM_QUEUE } from './exam-queue.constants';
import { DocumentsModule } from '../documents/documents.module';
import { GrokService } from '../ai/grok.service';
import { MaterialService } from '../ai/material.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: EXAM_QUEUE }),
    DocumentsModule,
  ],
  controllers: [ExamsController],
  providers: [ExamsService, ExamProcessor, GrokService, MaterialService],
})
export class ExamsModule {}
