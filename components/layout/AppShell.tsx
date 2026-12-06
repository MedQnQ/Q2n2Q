'use client';

import React from 'react';
import { useQnQ } from '@/lib/qnq-context';
import { trAuth } from '@/lib/i18n';
import { SidebarNav, TopHeader } from './TopHeader';
import {
  BroadcastBanner,
  PreLoginBottomBanner,
  SwitchCourseModal,
  ToastBanner
} from './BannersAndModals';
import { AuthFlow } from '@/components/auth/AuthFlow';
import { HomeView } from '@/components/portal/HomeView';
import { ListView } from '@/components/portal/ListView';
import {
  ExamLandingView,
  ExamResultView,
  ExamRunView,
  ExamsIndexView
} from '@/components/portal/ExamsView';
import { BuilderView } from '@/components/portal/BuilderView';
import { DashboardView } from '@/components/portal/DashboardView';
import { AnalyticsView } from '@/components/portal/AnalyticsView';
import {
  SearchPageView,
  SessionsPageView,
  SettingsPageView,
  SingleQuestionView,
  TrapsPageView
} from '@/components/portal/MiscViews';

function renderInstantPortalRoute(pathname: string, fallback: React.ReactNode): React.ReactNode {
  const clean = pathname || '/';
  if (clean === '/' || clean === '') {
    return <HomeView />;
  }
  if (clean === '/sessions') {
    return <SessionsPageView />;
  }
  if (clean.startsWith('/s/')) {
    const id = decodeURIComponent(clean.slice(3));
    return <ListView key={`s-${id}`} listKey={`session-${id}`} />;
  }
  if (clean === '/exams') {
    return <ExamsIndexView />;
  }
  if (clean.startsWith('/e/')) {
    const key = decodeURIComponent(clean.slice(3));
    return <ExamLandingView key={`e-${key}`} examKey={key} />;
  }
  if (clean.startsWith('/run/')) {
    const key = decodeURIComponent(clean.slice(5));
    return <ExamRunView key={`run-${key}`} examKey={key} />;
  }
  if (clean.startsWith('/r/')) {
    const id = decodeURIComponent(clean.slice(3));
    return <ExamResultView key={`r-${id}`} attemptId={id} />;
  }
  if (clean === '/builder') {
    return <BuilderView />;
  }
  if (clean === '/saved') {
    return <ListView key="list-marked" listKey="marked" />;
  }
  if (clean.startsWith('/list/')) {
    const key = decodeURIComponent(clean.slice(6));
    return <ListView key={`list-${key}`} listKey={key} />;
  }
  if (clean === '/traps') {
    return <TrapsPageView />;
  }
  if (clean === '/analytics') {
    return <AnalyticsView />;
  }
  if (clean === '/dashboard' || clean === '/settings') {
    return <DashboardView />;
  }
  if (clean === '/search') {
    return <SearchPageView initialQuery="" />;
  }
  if (clean.startsWith('/search/')) {
    const q = decodeURIComponent(clean.slice(8));
    return <SearchPageView initialQuery={q} />;
  }
  if (clean.startsWith('/q/')) {
    const id = decodeURIComponent(clean.slice(3));
    return <SingleQuestionView key={`q-${id}`} qId={id} />;
  }
  return fallback;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { bootStatus, lang, activePath } = useQnQ();
  const pathname = activePath || '/';

  if (bootStatus === 'booting' || bootStatus === 'loading_qdata') {
    return (
      <>
        <BroadcastBanner />
        <TopHeader />
        <main className="wrap page" id="app" tabIndex={-1}>
          <div style={{ padding: '4rem 1rem', textAlign: 'center', color: 'var(--ink-3)' }}>
            {trAuth('loadingQuestions', lang)}
          </div>
        </main>
        <PreLoginBottomBanner />
        <ToastBanner />
      </>
    );
  }

  if (bootStatus === 'unauthenticated') {
    return (
      <>
        <BroadcastBanner />
        <TopHeader />
        <main className="wrap page" id="app" tabIndex={-1}>
          {pathname === '/settings' ? <SettingsPageView /> : <AuthFlow />}
        </main>
        <PreLoginBottomBanner />
        <ToastBanner />
      </>
    );
  }

  return (
    <>
      <BroadcastBanner />
      <div className="qnq-shell is-auth">
        <SidebarNav />
        <div className="qnq-workspace">
          <TopHeader />
          <main className="wrap page qnq-main" id="app" tabIndex={-1}>
            {renderInstantPortalRoute(pathname, children)}
          </main>
        </div>
      </div>
      <SwitchCourseModal />
      <ToastBanner />
    </>
  );
}
