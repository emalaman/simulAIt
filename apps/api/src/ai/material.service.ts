import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Prepares the material that goes into the prompt.
 *
 * - Small document  -> full text passed directly.
 * - Large document  -> RAG. In the MVP, uses representative sampling
 *   (coverage map-reduce): slices the text and selects chunks distributed
 *   across the whole document, ensuring questions cover beginning, middle, and end.
 *
 * Production upgrade: generate embeddings for each chunk (text-embedding-004),
 * store in document_chunks (pgvector), and retrieve by similarity/clustering.
 */
@Injectable()
export class MaterialService {
  private readonly threshold: number;

  constructor(private readonly config: ConfigService) {
    this.threshold = this.config.get<number>('RAG_CHAR_THRESHOLD', 120000);
  }

  prepare(fullText: string): { material: string; usedRag: boolean } {
    if (fullText.length <= this.threshold) {
      return { material: fullText, usedRag: false };
    }

    const chunkSize = 2000;
    const chunks: string[] = [];
    for (let i = 0; i < fullText.length; i += chunkSize) {
      chunks.push(fullText.slice(i, i + chunkSize));
    }

    // How many chunks fit within the approximate character budget.
    const budgetChunks = Math.max(1, Math.floor(this.threshold / chunkSize));
    const step = Math.max(1, Math.floor(chunks.length / budgetChunks));

    const selected: string[] = [];
    for (let i = 0; i < chunks.length && selected.length < budgetChunks; i += step) {
      selected.push(chunks[i]);
    }

    return {
      material: selected.join('\n\n[...]\n\n'),
      usedRag: true,
    };
  }
}
