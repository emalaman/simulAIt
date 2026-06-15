import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import {
  Difficulty,
  ExamPayload,
  examPayloadSchema,
  examJsonSchema,
} from '@simulait/shared';
import { buildSystemPrompt, buildUserPrompt } from './prompt';

/**
 * Exam generation engine via Grok (xAI).
 * The xAI API is OpenAI-compatible, so we use the `openai` SDK pointed at
 * the xAI endpoint. Output is guaranteed by structured outputs
 * (response_format: json_schema) plus a final Zod validation layer.
 */
@Injectable()
export class GrokService {
  private readonly logger = new Logger(GrokService.name);
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(private readonly config: ConfigService) {
    this.client = new OpenAI({
      apiKey: this.config.getOrThrow<string>('GROK_API_KEY'),
      baseURL: this.config.get<string>('GROK_BASE_URL', 'https://api.x.ai/v1'),
    });
    this.model = this.config.get<string>('GROK_MODEL', 'grok-3');
  }

  async generateExam(
    material: string,
    questionCount: number,
    difficulty: Difficulty,
  ): Promise<ExamPayload> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      temperature: 0.4,
      messages: [
        { role: 'system', content: buildSystemPrompt(questionCount, difficulty) },
        { role: 'user', content: buildUserPrompt(material) },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'exam',
          strict: true,
          schema: examJsonSchema as unknown as Record<string, unknown>,
        },
      },
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) throw new Error('Empty response from model');

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      this.logger.error(`Invalid JSON from model: ${raw.slice(0, 200)}`);
      throw new Error('The AI returned malformed JSON');
    }

    // Final defense layer: validates structure, option count, etc.
    const result = examPayloadSchema.safeParse(parsed);
    if (!result.success) {
      this.logger.error(`Invalid schema: ${result.error.message}`);
      throw new Error('The generated exam failed schema validation');
    }

    return result.data;
  }
}
