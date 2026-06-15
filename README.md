# SimulAIt — AI-Powered Practice Exam Platform

> **Open-source initiative for students preparing for school exams and professional certifications.**

SimulAIt is a free, open-source platform that generates multiple-choice practice exams (A–E) from any study material (PDF, DOCX, TXT) using AI. Upload your notes or textbook chapters and get a ready-to-take exam in seconds.

---

## Who is this for?

- Students studying for **high school or university exams**
- Candidates preparing for **professional certifications** (IT, cloud, finance, law, healthcare, etc.)
- Teachers who want to **quickly generate quizzes** from their own materials
- Anyone who learns better through active recall and practice tests

---

## How it works

1. **Upload** a study document (PDF, DOCX, or plain text).
2. **Request an exam** — SimulAIt sends your document to the AI model, which generates structured multiple-choice questions with explanations.
3. **Take the exam** — answer in the browser (or mobile app). Results and explanations are shown immediately.

```
User uploads doc → text is extracted → job is queued
→ AI worker generates questions → exam is ready → user takes the test
```

---

## Architecture

```
simulait/
├── apps/
│   ├── api/     NestJS — REST /api/v1, JWT auth, file upload, BullMQ queue + Grok worker
│   └── web/     Next.js + Tailwind CSS — login, exam creation, and test-taking UI
└── packages/
    └── shared/  Zod schema contract shared by API, worker, and web
```

### Tech stack

| Layer     | Technology |
|-----------|------------|
| API       | NestJS, Prisma, PostgreSQL (pgvector), BullMQ (Redis), Passport-JWT, argon2 |
| AI        | Grok / xAI via OpenAI-compatible SDK (`grok-3`), JSON output via `response_format: json_schema` |
| Web       | Next.js (App Router), Tailwind CSS |
| Shared    | Zod (single source of truth for the exam schema) |

---

## Prerequisites

- Node.js 20+
- Docker (for PostgreSQL + Redis)
- A `GROK_API_KEY` from the [xAI Console](https://console.x.ai)

---

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/your-org/simulait.git
cd simulait

# 2. Set up environment variables
cp .env.example .env
cp .env.example apps/api/.env
# Edit GROK_API_KEY and JWT secrets in both files

# 3. Install dependencies (npm workspaces)
npm install

# 4. Start PostgreSQL + Redis
npm run infra:up

# 5. Run database migrations
npm run prisma:generate
npm run prisma:migrate

# 6. Build the shared package
npm run build:shared

# 7. Start the development servers (API :3001 + Web :3000)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, upload a study document, and generate your first exam.

---

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_HOST` / `REDIS_PORT` | Redis for the job queue |
| `JWT_ACCESS_SECRET` | Secret for access tokens (change before deploying) |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens (change before deploying) |
| `GROK_API_KEY` | Your xAI API key |
| `GROK_MODEL` | AI model to use (default: `grok-3`) |
| `STORAGE_DRIVER` | `local` (default) or `s3` |
| `RAG_CHAR_THRESHOLD` | Character limit above which RAG is used instead of full-text (default: `120000`) |
| `CORS_ORIGIN` | Allowed origin for the web client |
| `NEXT_PUBLIC_API_URL` | API base URL used by the Next.js frontend |

---

## API Reference (`/api/v1`)

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/auth/register` | Create a new account |
| POST | `/auth/login` | Sign in and receive tokens |
| POST | `/auth/refresh` | Rotate the refresh token |
| POST | `/auth/logout` | Revoke session |
| GET  | `/auth/me` | Get current user |
| POST | `/documents` | Upload a study document (multipart `file`) |
| GET  | `/documents` | List uploaded documents |
| POST | `/exams` | Create an exam — async, returns `202 Accepted` |
| GET  | `/exams` | List all exams |
| GET  | `/exams/:id` | Get exam detail (poll until `status=ready`) |
| POST | `/exams/:id/attempts` | Submit answers and receive scored results |

---

## Mobile-Ready

The API is a stateless, versioned REST service authenticated via Bearer tokens (no session cookies). A React Native / Expo app can consume the exact same endpoints — just reuse `packages/shared` and the API client logic from `apps/web/src/lib/api.ts`.

---

## Scaling Workers (Production)

By default, the AI worker runs inside the same process as the API. To scale question generation independently:

```bash
npm run build -w @simulait/api
node apps/api/dist/main.js   # one or more API instances
# Additional worker-only instances consuming the same Redis queue
```

---

## Contributing

SimulAIt is open source and welcomes contributions. Whether you are a student, teacher, or developer, you can help by:

- Reporting bugs or suggesting features via Issues
- Improving the AI prompt in `apps/api/src/ai/prompt.ts`
- Adding support for new document formats
- Translating the UI into other languages
- Writing tests or improving documentation

Please open an issue before submitting a large pull request so we can discuss the approach.

---

## License

MIT — free to use, modify, and distribute.
