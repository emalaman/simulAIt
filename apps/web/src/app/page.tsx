'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { tokenStore } from '@/lib/api';

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace(tokenStore.access ? '/exams' : '/login');
  }, [router]);
  return (
    <main className="flex min-h-screen items-center justify-center text-slate-400">
      Carregando…
    </main>
  );
}
