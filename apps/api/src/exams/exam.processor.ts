import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { GrokService } from '../ai/grok.service';
import { MaterialService } from '../ai/material.service';
import { EXAM_QUEUE, GenerateExamJob } from './exam-queue.constants';

/**
 * Worker that consumes the queue and generates the exam.
 * Runs inside the same process as the API by default; in production it can
 * run standalone (horizontal scaling independent of the API) with `npm run worker`.
 */
@Processor(EXAM_QUEUE, { concurrency: 3 })
export class ExamProcessor extends WorkerHost {
  private readonly logger = new Logger(ExamProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly grok: GrokService,
    private readonly material: MaterialService,
  ) {
    super();
  }

  async process(job: Job<GenerateExamJob>): Promise<void> {
    const { examId } = job.data;
    this.logger.log(`Generating exam ${examId} (attempt ${job.attemptsMade + 1})`);

    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: { document: true },
    });
    if (!exam || !exam.document?.extractedText) {
      throw new Error(`Exam ${examId} has no valid document or extracted text`);
    }

    await this.prisma.exam.update({
      where: { id: examId },
      data: { status: 'processing' },
    });

    try {
      const { material, usedRag } = this.material.prepare(
        exam.document.extractedText,
      );
      if (usedRag) {
        this.logger.log(`Exam ${examId}: large document, using RAG`);
      }

      const payload = await this.grok.generateExam(
        material,
        exam.questionCount ?? 10,
        exam.difficulty,
      );

      await this.prisma.exam.update({
        where: { id: examId },
        data: {
          status: 'ready',
          payload: payload as unknown as object,
          questionCount: payload.questions.length,
          completedAt: new Date(),
          errorMessage: null,
        },
      });
      this.logger.log(`Exam ${examId} ready (${payload.questions.length} questions)`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      // Only mark as failed once all attempts are exhausted; otherwise let BullMQ
      // retry (the throw below triggers the configured backoff).
      const isLastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      if (isLastAttempt) {
        await this.prisma.exam.update({
          where: { id: examId },
          data: { status: 'failed', errorMessage: message },
        });
      }
      this.logger.error(`Failed to generate exam ${examId}: ${message}`);
      throw err;
    }
  }
}
