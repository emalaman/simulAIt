import type { Metadata } from 'next';
import './globals.css';
import { I18nProvider } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'SimulAIt — AI-generated quizzes',
  description: 'Generate multiple-choice quizzes from your study material.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <I18nProvider>
          <div className="min-h-screen">{children}</div>
        </I18nProvider>
      </body>
    </html>
  );
}
