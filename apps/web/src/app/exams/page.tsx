'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, tokenStore } from '@/lib/api';
import { useI18n, LanguageSwitcher, type TKey } from '@/lib/i18n';
import type { ExamSummary, ExamStats } from '@simulait/shared';

const STATUS_KEY: Record<string, { key: TKey; cls: string }> = {
  queued: { key: 'status.queued', cls: 'bg-slate-100 text-slate-600' },
  processing: { key: 'status.processing', cls: 'bg-amber-100 text-amber-700' },
  ready: { key: 'status.ready', cls: 'bg-emerald-100 text-emerald-700' },
  failed: { key: 'status.failed', cls: 'bg-red-100 text-red-700' },
};

export default function ExamsPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [stats, setStats] = useState<ExamStats | null>(null);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [docId, setDocId] = useState<string | null>(null);
  const [docName, setDocName] = useState<string | null>(null);
  const [questionCount, setQuestionCount] = useState(10);
  const [difficulty, setDifficulty] = useState('medium');
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const [list, st] = await Promise.all([api.listExams(), api.examStats()]);
      setExams(list);
      setStats(st);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    }
  }, []);

  useEffect(() => {
    if (!tokenStore.access) {
      router.replace('/login');
      return;
    }
    refresh();
  }, [router, refresh]);

  // Poll while any exam is still being generated.
  useEffect(() => {
    const pending = exams.some((e) => e.status === 'queued' || e.status === 'processing');
    if (!pending) return;
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, [exams, refresh]);

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const doc = await api.uploadDocument(file);
      setDocId(doc.id);
      setDocName(doc.filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function onCreate() {
    if (!docId) return;
    setCreating(true);
    setError(null);
    try {
      await api.createExam(docId, questionCount, difficulty);
      setDocId(null);
      setDocName(null);
      if (fileInput.current) fileInput.current.value = '';
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setCreating(false);
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm(t('exams.deleteConfirm'))) return;
    try {
      await api.deleteExam(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    }
  }

  function logout() {
    tokenStore.clear();
    router.replace('/login');
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-brand-600">SimulAIt</h1>
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <button onClick={logout} className="text-sm text-slate-500 hover:underline">
            {t('auth.signout')}
          </button>
        </div>
      </header>

      {/* Create new exam */}
      <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold">{t('exams.new')}</h2>
        <p className="mt-1 text-sm text-slate-500">{t('exams.uploadHint')}</p>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="text-xs font-medium text-slate-600">{t('exams.document')}</label>
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={onUpload}
              disabled={uploading}
              className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-600"
            />
            {docName && <p className="mt-1 text-xs text-emerald-600">✓ {docName}</p>}
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">{t('exams.questions')}</label>
            <input
              type="number"
              min={1}
              max={50}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="mt-1 w-20 rounded-lg border border-slate-300 px-2 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">{t('exams.difficulty')}</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 px-2 py-2 text-sm"
            >
              <option value="easy">{t('exams.easy')}</option>
              <option value="medium">{t('exams.medium')}</option>
              <option value="hard">{t('exams.hard')}</option>
            </select>
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <button
          onClick={onCreate}
          disabled={!docId || creating || uploading}
          className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
        >
          {creating ? t('exams.sending') : t('exams.generate')}
        </button>
      </section>

      {/* Exam list + average column */}
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {/* Exam list */}
        <section className="md:col-span-2">
          <h2 className="text-lg font-semibold">{t('exams.yours')}</h2>
          <div className="mt-4 space-y-3">
            {exams.length === 0 && (
              <p className="text-sm text-slate-400">{t('exams.empty')}</p>
            )}
            {exams.map((exam) => {
              const status = STATUS_KEY[exam.status];
              const clickable = exam.status === 'ready';
              return (
                <div
                  key={exam.id}
                  className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
                >
                  <div className="min-w-0 flex-1">
                    {clickable ? (
                      <Link href={`/exams/${exam.id}`} className="font-medium hover:text-brand-600">
                        {exam.title}
                      </Link>
                    ) : (
                      <p className="font-medium">{exam.title}</p>
                    )}
                    <p className="text-xs text-slate-500">
                      {exam.questionCount ?? '—'} {t('exams.questionsShort')} · {exam.difficulty}
                    </p>
                  </div>

                  {/* Per-exam score column */}
                  <div className="mx-4 w-16 flex-none text-center">
                    {exam.lastScore != null ? (
                      <>
                        <p className="text-lg font-bold text-brand-600">{exam.lastScore}%</p>
                        <p className="text-[10px] uppercase tracking-wide text-slate-400">
                          {t('exams.score')}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-slate-300">{t('exams.notTaken')}</p>
                    )}
                  </div>

                  <span className={`flex-none rounded-full px-3 py-1 text-xs font-medium ${status.cls}`}>
                    {t(status.key)}
                  </span>

                  <button
                    onClick={() => onDelete(exam.id)}
                    title={t('exams.delete')}
                    aria-label={t('exams.delete')}
                    className="ml-3 flex-none rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    🗑
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Sidebar: average of recent attempts */}
        <aside className="md:col-span-1">
          <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
            <p className="text-sm font-medium text-slate-500">{t('stats.title')}</p>
            {stats && stats.average != null ? (
              <>
                <p className="mt-1 text-4xl font-bold text-brand-600">{stats.average}%</p>
                <p className="mt-1 text-xs text-slate-400">
                  {t('stats.subtitle', { n: stats.count })}
                </p>
              </>
            ) : (
              <p className="mt-3 text-xs text-slate-400">{t('stats.empty')}</p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
