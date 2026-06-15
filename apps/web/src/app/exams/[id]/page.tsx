'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, tokenStore } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { ExamDetail } from '@simulait/shared';

type Result = Awaited<ReturnType<typeof api.submitAttempt>>;

export default function ExamTakePage() {
  const router = useRouter();
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!tokenStore.access) {
      router.replace('/login');
      return;
    }
    api
      .getExam(params.id)
      .then(setExam)
      .catch((err) => setError(err.message));
  }, [params.id, router]);

  if (error) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10">
        <p className="text-red-600">{error}</p>
        <Link href="/exams" className="text-brand-600 hover:underline">
          ← {t('common.back')}
        </Link>
      </main>
    );
  }

  if (!exam || !exam.payload) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 text-slate-400">{t('take.loading')}</main>
    );
  }

  const questions = exam.payload.questions;
  const answeredCount = Object.keys(answers).length;
  const correctionsById = new Map(
    result?.corrections.map((c) => [c.questionId, c]) ?? [],
  );

  function select(questionId: string, optionId: string) {
    if (result) return; // locked after grading
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  }

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      setResult(await api.submitAttempt(params.id, answers));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 pb-28">
      <Link href="/exams" className="text-sm text-brand-600 hover:underline">
        ← {t('take.back')}
      </Link>
      <h1 className="mt-2 text-2xl font-bold">{exam.payload.examTitle}</h1>

      {result && (
        <div className="mt-4 rounded-2xl bg-brand-600 p-6 text-white shadow">
          <p className="text-sm opacity-90">{t('take.result')}</p>
          <p className="text-4xl font-bold">{result.score}%</p>
          <p className="mt-1 text-sm opacity-90">
            {t('take.correctOf', { c: result.correct, t: result.total })}
          </p>
        </div>
      )}

      <div className="mt-6 space-y-5">
        {questions.map((q, idx) => {
          const correction = correctionsById.get(q.id);
          return (
            <article
              key={q.id}
              className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200"
            >
              <p className="font-medium">
                <span className="mr-2 text-brand-600">{idx + 1}.</span>
                {q.statement}
              </p>

              <div className="mt-4 space-y-2">
                {q.options.map((opt) => {
                  const selected = answers[q.id] === opt.id;
                  let cls =
                    'border-slate-200 hover:border-brand-400 hover:bg-brand-50';
                  if (result && correction) {
                    if (opt.id === correction.correctAnswer) {
                      cls = 'border-emerald-400 bg-emerald-50';
                    } else if (selected && !correction.isCorrect) {
                      cls = 'border-red-400 bg-red-50';
                    } else {
                      cls = 'border-slate-200 opacity-70';
                    }
                  } else if (selected) {
                    cls = 'border-brand-500 bg-brand-50';
                  }
                  return (
                    <button
                      key={opt.id}
                      onClick={() => select(q.id, opt.id)}
                      disabled={!!result}
                      className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${cls}`}
                    >
                      <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full border border-current text-xs font-semibold">
                        {opt.id}
                      </span>
                      <span>{opt.text}</span>
                    </button>
                  );
                })}
              </div>

              {result && correction && (
                <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  <strong>{t('take.answerKey')} {correction.correctAnswer}.</strong>{' '}
                  {q.explanation}
                </p>
              )}
            </article>
          );
        })}
      </div>

      {!result && (
        <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between">
            <span className="text-sm text-slate-500">
              {t('take.answered', { a: answeredCount, t: questions.length })}
            </span>
            <button
              onClick={submit}
              disabled={submitting || answeredCount === 0}
              className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              {submitting ? t('take.grading') : t('take.finish')}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
