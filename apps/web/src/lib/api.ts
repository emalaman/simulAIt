'use client';

import type { ExamSummary, ExamDetail, ExamStats } from '@simulait/shared';

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

const ACCESS_KEY = 'simulait_access';
const REFRESH_KEY = 'simulait_refresh';

export const tokenStore = {
  get access() {
    return typeof window !== 'undefined' ? localStorage.getItem(ACCESS_KEY) : null;
  },
  get refresh() {
    return typeof window !== 'undefined' ? localStorage.getItem(REFRESH_KEY) : null;
  },
  set(access: string, refresh: string) {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

async function request<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (tokenStore.access) {
    headers.set('Authorization', `Bearer ${tokenStore.access}`);
  }
  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  // Access token expired: attempt one refresh and retry the original call.
  if (res.status === 401 && retry && tokenStore.refresh) {
    const ok = await tryRefresh();
    if (ok) return request<T>(path, options, false);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `Error ${res.status}`);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: tokenStore.refresh }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    tokenStore.set(data.accessToken, data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

export const api = {
  async login(email: string, password: string) {
    const data = await request<{ accessToken: string; refreshToken: string }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
    );
    tokenStore.set(data.accessToken, data.refreshToken);
  },

  async register(email: string, password: string, name?: string) {
    const data = await request<{ accessToken: string; refreshToken: string }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify({ email, password, name }) },
    );
    tokenStore.set(data.accessToken, data.refreshToken);
  },

  uploadDocument(file: File) {
    const form = new FormData();
    form.append('file', file);
    return request<{ id: string; filename: string; extractStatus: string }>(
      '/documents',
      { method: 'POST', body: form },
    );
  },

  createExam(documentId: string, questionCount: number, difficulty: string) {
    return request<ExamSummary>('/exams', {
      method: 'POST',
      body: JSON.stringify({ documentId, questionCount, difficulty }),
    });
  },

  listExams() {
    return request<ExamSummary[]>('/exams');
  },

  examStats() {
    return request<ExamStats>('/exams/stats');
  },

  getExam(id: string) {
    return request<ExamDetail>(`/exams/${id}`);
  },

  deleteExam(id: string) {
    return request<void>(`/exams/${id}`, { method: 'DELETE' });
  },

  submitAttempt(id: string, answers: Record<string, string>) {
    return request<{
      score: number;
      correct: number;
      total: number;
      corrections: Array<{
        questionId: string;
        given: string | null;
        correctAnswer: string;
        isCorrect: boolean;
        explanation: string;
      }>;
    }>(`/exams/${id}/attempts`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    });
  },
};
