import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from '../documents/documents.service';
import { CreateExamDto } from './dto/create-exam.dto';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';
import { EXAM_QUEUE, GenerateExamJob } from './exam-queue.constants';
import { ExamPayload, ExamSummary, ExamDetail, ExamStats } from '@simulait/shared';

/** How many recent attempts are included in the average shown to the user. */
const STATS_WINDOW = 5;

@Injectable()
export class ExamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: DocumentsService,
    @InjectQueue(EXAM_QUEUE) private readonly examQueue: Queue<GenerateExamJob>,
  ) {}

  /** Creates the exam with status=queued and enqueues the job. Returns immediately. */
  async create(userId: string, dto: CreateExamDto): Promise<ExamSummary> {
    const doc = await this.documents.getOwned(userId, dto.documentId);
    if (doc.extractStatus !== 'extracted' || !doc.extractedText) {
      throw new BadRequestException(
        'The document text has not been extracted yet.',
      );
    }

    const exam = await this.prisma.exam.create({
      data: {
        userId,
        documentId: doc.id,
        title: dto.title ?? `Exam: ${doc.filename}`,
        questionCount: dto.questionCount ?? 10,
        difficulty: dto.difficulty ?? 'medium',
        status: 'queued',
      },
    });

    await this.examQueue.add(
      'generate',
      { examId: exam.id },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );

    return this.toSummary(exam, null);
  }

  async list(userId: string): Promise<ExamSummary[]> {
    const exams = await this.prisma.exam.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        attempts: {
          orderBy: { finishedAt: 'desc' },
          take: 1,
          select: { score: true },
        },
      },
    });
    return exams.map((e) =>
      this.toSummary(e, e.attempts[0]?.score != null ? Number(e.attempts[0].score) : null),
    );
  }

  /** Average score of the user's last N attempts (across all exams). */
  async getStats(userId: string): Promise<ExamStats> {
    const attempts = await this.prisma.attempt.findMany({
      where: { userId, score: { not: null } },
      orderBy: { finishedAt: 'desc' },
      take: STATS_WINDOW,
      select: { score: true },
    });
    if (attempts.length === 0) {
      return { average: null, count: 0, window: STATS_WINDOW };
    }
    const sum = attempts.reduce((acc, a) => acc + Number(a.score), 0);
    return {
      average: Number((sum / attempts.length).toFixed(2)),
      count: attempts.length,
      window: STATS_WINDOW,
    };
  }

  async getDetail(userId: string, examId: string): Promise<ExamDetail> {
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, userId },
      include: {
        attempts: {
          orderBy: { finishedAt: 'desc' },
          take: 1,
          select: { score: true },
        },
      },
    });
    if (!exam) throw new NotFoundException('Exam not found');
    const lastScore =
      exam.attempts[0]?.score != null ? Number(exam.attempts[0].score) : null;
    return {
      ...this.toSummary(exam, lastScore),
      payload: (exam.payload as ExamPayload | null) ?? null,
    };
  }

  /** Deletes an exam owned by the user (attempts cascade). */
  async remove(userId: string, examId: string): Promise<void> {
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, userId },
      select: { id: true },
    });
    if (!exam) throw new NotFoundException('Exam not found');
    await this.prisma.exam.delete({ where: { id: examId } });
  }

  /** Grades the attempt by comparing answers against the payload answer key. */
  async submitAttempt(userId: string, examId: string, dto: SubmitAttemptDto) {
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, userId },
    });
    if (!exam) throw new NotFoundException('Exam not found');
    if (exam.status !== 'ready' || !exam.payload) {
      throw new BadRequestException('The exam is not ready yet');
    }

    const payload = exam.payload as unknown as ExamPayload;
    let correct = 0;
    const corrections = payload.questions.map((q) => {
      const given = dto.answers[q.id];
      const isCorrect = given === q.correctAnswer;
      if (isCorrect) correct++;
      return {
        questionId: q.id,
        given: given ?? null,
        correctAnswer: q.correctAnswer,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const total = payload.questions.length;
    const score = Number(((correct / total) * 100).toFixed(2));

    const attempt = await this.prisma.attempt.create({
      data: {
        examId,
        userId,
        answers: dto.answers,
        score,
        finishedAt: new Date(),
      },
    });

    return { attemptId: attempt.id, score, correct, total, corrections };
  }

  private toSummary(
    exam: {
      id: string;
      title: string;
      status: string;
      questionCount: number | null;
      difficulty: string;
      createdAt: Date;
      completedAt: Date | null;
      errorMessage: string | null;
    },
    lastScore: number | null,
  ): ExamSummary {
    return {
      id: exam.id,
      title: exam.title,
      status: exam.status as ExamSummary['status'],
      questionCount: exam.questionCount,
      difficulty: exam.difficulty as ExamSummary['difficulty'],
      createdAt: exam.createdAt.toISOString(),
      completedAt: exam.completedAt?.toISOString() ?? null,
      errorMessage: exam.errorMessage,
      lastScore,
    };
  }
}
