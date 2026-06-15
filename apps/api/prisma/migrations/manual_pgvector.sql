-- Migration manual de RAG: habilita pgvector e adiciona a coluna de embeddings
-- + índice de similaridade. Rode APÓS `prisma migrate` (o Prisma cria a tabela
-- document_chunks sem o tipo vector, que ele ainda não modela nativamente).
--
--   psql "$DATABASE_URL" -f apps/api/prisma/migrations/manual_pgvector.sql

CREATE EXTENSION IF NOT EXISTS vector;

ALTER TABLE document_chunks
  ADD COLUMN IF NOT EXISTS embedding vector(768);

CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx
  ON document_chunks USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
