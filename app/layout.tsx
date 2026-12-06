import type { Metadata, Viewport } from 'next';
import './globals.css';
import { QnQProvider } from '@/lib/qnq-context';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = {
  title: 'Medical QnQ · Questions & Quizzes',
  description:
    'Bilingual Medical Questions & Quizzes Portal with timed exams, custom quiz builder, cloud sync, and spaced study analytics.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/favicon.svg',
    apple: '/icons/icon-180.png'
  },
  openGraph: {
    title: 'Medical QnQ · Questions & Quizzes',
    description:
      'Bilingual Medical Questions & Quizzes Portal with timed exams, custom quiz builder, cloud sync, and spaced study analytics.'
  }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F5F2EA'
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" dir="ltr" data-theme="auto" suppressHydrationWarning>
      <body>
        <QnQProvider>
          <AppShell>{children}</AppShell>
        </QnQProvider>
      </body>
    </html>
  );
}
