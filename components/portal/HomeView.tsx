'use client';

import React from 'react';
import Link from 'next/link';
import { useQnQ } from '@/lib/qnq-context';
import { faNum, trApp, trAuth } from '@/lib/i18n';
import { pct, safeConfirm, scoreOf, statsFor } from '@/lib/qnq-utils';
import { ArcGauge, Icon } from '@/components/ui/Icons';
import { FooterNote } from './QuestionCard';

export function SessGrid() {
  const { qdata, lang, st, sessQs } = useQnQ();
  const sessions = qdata?.sessions || [];

  return (
    <div className="sgrid">
      {sessions.map(s => {
        const ids = sessQs(s.id).map(q => q.id);
        const x = statsFor(ids, st.a);
        const qCntTxt =
          lang === 'fa' ? `${faNum(ids.length, 'fa')} سؤال` : `${ids.length} questions`;
        const ansTxt =
          lang === 'fa'
            ? `${faNum(x.done, 'fa')} پاسخ‌داده‌شده${
                x.no ? ' · ' + faNum(x.no, 'fa') + ' نادرست' : ''
              }`
            : `${x.done} answered${x.no ? ' · ' + x.no + ' wrong' : ''}`;

        return (
          <Link key={s.id} className={`scard g-${s.color}`} href={`/s/${s.id}`}>
            <span className="sn">{s.eyebrow}</span>
            <h3>{s.title}</h3>
            <div className="bar" aria-hidden="true">
              <i style={{ width: `${pct(x.ok, x.total)}%` }}></i>
            </div>
            <div className="row">
              <span>{qCntTxt}</span>
              <span>{ansTxt}</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function ExamGrid() {
  const { lang, st, exams, byId } = useQnQ();

  return (
    <div className="examgrid">
      {exams.map(e => {
        const ids = e.items.map(i => i.id);
        const x = statsFor(ids, st.a);
        const at = st.att.filter(a => a.key === e.slug);
        const best = at.length
          ? Math.max(...at.map(a => scoreOf(a, byId).pct))
          : null;
        const rowLeft =
          lang === 'fa'
            ? `${faNum(ids.length, 'fa')} سؤال · ${faNum(x.done, 'fa')} پاسخ‌داده‌شده`
            : `${ids.length} questions · ${x.done} answered`;
        const rowRight =
          best == null
            ? ''
            : lang === 'fa'
            ? `بهترین: ${faNum(best, 'fa')}٪`
            : `Best: ${best}%`;

        return (
          <Link key={e.slug} className={`ecard g-${e.color}`} href={`/e/${e.slug}`}>
            <h3>{e.name}</h3>
            <div className="sub">{trApp('examFile', lang)}</div>
            <div className="bar" aria-hidden="true">
              <i style={{ width: `${pct(x.ok, x.total)}%` }}></i>
            </div>
            <div className="row">
              <span>{rowLeft}</span>
              <span>{rowRight}</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function HomeView() {
  const {
    qdata,
    course,
    lang,
    st,
    isGuestMode,
    setSwitchModalOpen,
    logout
  } = useQnQ();

  const qs = qdata?.questions || [];
  const sessions = qdata?.sessions || [];
  const all = statsFor(qs.map(q => q.id), st.a);
  const compPct = pct(all.done, all.total);
  const markedCnt = Object.keys(st.m).length;
  const hasProgress = Object.keys(st.a).length > 0 || markedCnt > 0;

  const ansStatLbl =
    lang === 'fa'
      ? `پاسخ‌داده‌شده (${faNum(compPct, 'fa')}٪)`
      : `Answered (${compPct}%)`;
  const accVal = all.done
    ? faNum(pct(all.ok, all.done), lang) + (lang === 'fa' ? '٪' : '%')
    : '—';
  const gaugeLbl = lang === 'fa' ? 'درصد تکمیل' : 'Completion';

  const rep = qs.filter(q => (q.exams || []).length >= 3).length;
  const trapN = qs.reduce((n, q) => n + (q.traps?.length || 0), 0);
  const courseTitle = course?.title || qdata?.title || 'Medical QnQ';

  return (
    <>
      <section className="hero">
        <i className="sq1"></i>
        <i className="sq2"></i>
        <i className="dots"></i>
        <i className="ring"></i>
        <div className="in">
          <span className="kick">MEDICAL QnQ · QUESTIONS &amp; QUIZZES</span>
          <h1>
            {courseTitle}
            <span>Medical QnQ</span>
          </h1>
          <p className="lead">
            {lang === 'fa' ? (
              <>
                شامل <b>{faNum(qs.length, 'fa')} سؤال</b> در{' '}
                <b>{faNum(sessions.length, 'fa')} جلسه</b>، همراه با پاسخ تشریحی، درس‌نامه، دام‌های
                امتحانی، آزمون‌ساز شخصی و نشان‌گذاری.
              </>
            ) : (
              <>
                Contains <b>{qs.length} questions</b> across <b>{sessions.length} sessions</b>, with
                detailed answers, lessons, exam traps, custom quiz builder and saved notes.
              </>
            )}
          </p>
          <div className="actions" style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
            <Link className="btn" href="/sessions">
              <Icon name="list" /> {trApp('startWithSessions', lang)}
            </Link>
            <Link className="btn teal" href="/builder">
              <Icon name="sliders" /> {trApp('navBuilder', lang)}
            </Link>
            <Link className="btn alt" href="/exams">
              <Icon name="exam" /> {trApp('examFiles', lang)}
            </Link>
            <Link className="btn alt" href="/analytics">
              <Icon name="chart" /> {lang === 'fa' ? 'تحلیل عملکرد' : 'Analytics'}
            </Link>
            <button
              type="button"
              className="btn rust"
              onClick={() => setSwitchModalOpen(true)}
            >
              {trApp('switchCourse', lang)}
            </button>
            <button
              type="button"
              className="btn red"
              onClick={() => {
                if (safeConfirm(trAuth('confirmLogout', lang))) logout();
              }}
            >
              {trApp('logoutBtn', lang)}
            </button>
          </div>
        </div>
      </section>

      {isGuestMode && (
        <div
          className="resume"
          style={{
            background: 'var(--mustard-s)',
            boxShadow: '4px 4px 0 var(--mustard)'
          }}
        >
          <span>
            {lang === 'fa' ? (
              <>
                <b>حالت مهمان (نسخه آزمایشی رایگان):</b> شما به{' '}
                <b>{faNum(qs.length, 'fa')} سؤال ثابت</b> از این درس دسترسی دارید. برای دسترسی به
                آزمون‌ساز، آزمون زمان‌دار، ذخیره سؤالات و کل بانک سؤال، با کد لایسنس ثبت‌نام کنید
                یا وارد حساب خود شوید.
              </>
            ) : (
              <>
                <b>Guest Mode (Free Preview):</b> You have access to{' '}
                <b>{qs.length} fixed sample questions</b> in this course. Register with a license
                code or log in to unlock Quiz Builder, Timed Exams, Saved Questions &amp; Notes.
              </>
            )}
          </span>
          <button type="button" className="btn sm teal" onClick={() => logout()}>
            {trApp('guestLockLoginBtn', lang)}
          </button>
        </div>
      )}

      {hasProgress && st.last && st.last !== '/' && (
        <div className="resume">
          <span>{trApp('pickUpLeftOff', lang)}</span>
          <Link className="btn sm" href={st.last}>
            <Icon name="play" fill /> {trApp('continueBtn', lang)}
          </Link>
        </div>
      )}

      {st.draft && !isGuestMode && (
        <div
          className="resume"
          style={{
            background: 'var(--rust-s)',
            boxShadow: '4px 4px 0 var(--rust)'
          }}
        >
          <span>
            {trApp('unfinishedExamHome', lang)} {st.draft.title}
          </span>
          <Link className="btn sm rust" href={`/run/${st.draft.key}`}>
            {trApp('resumeExam', lang)}
          </Link>
        </div>
      )}

      <div className="stats stats-home-5">
        <div className="stat g-navy">
          <div className="v">{faNum(qs.length, lang)}</div>
          <div className="l">{trApp('questionsStat', lang)}</div>
        </div>
        <div className="stat g-teal">
          <div className="v">{faNum(all.done, lang)}</div>
          <div className="l">{ansStatLbl}</div>
        </div>
        <div className="stat g-mustard">
          <div className="v">{accVal}</div>
          <div className="l">{trApp('accuracyStat', lang)}</div>
        </div>
        <div className="stat g-rust">
          <div className="v">{faNum(markedCnt, lang)}</div>
          <div className="l">{trApp('bookmarkedStat', lang)}</div>
        </div>
        <ArcGauge
          pctVal={compPct}
          doneCount={all.done}
          totalCount={all.total}
          labelText={gaugeLbl}
          colorCls="g-teal"
          lang={lang}
        />
      </div>

      <div className="quick">
        <Link className="qk g-teal" href="/builder">
          <Icon name="sliders" />
          {trApp('builderTitle', lang)}
          <small>{trApp('builderSub', lang)}</small>
        </Link>
        <Link className="qk g-mustard" href="/saved">
          <Icon name="star" />
          {trApp('kindMarked', lang)}
          <small>
            {faNum(markedCnt, lang)} {trApp('toReview', lang)}
          </small>
        </Link>
        <Link className="qk g-rust" href="/list/wrong">
          <Icon name="x" />
          {trApp('kindWrong', lang)}
          <small>
            {faNum(all.no, lang)} {trApp('questionsCountUnit', lang)}
          </small>
        </Link>
        <Link className="qk g-teal" href="/list/repeated">
          <Icon name="fire" />
          {trApp('kindRepeated', lang)}
          <small>
            {faNum(rep, lang)} {trApp('in3PlusExams', lang)}
          </small>
        </Link>
        <Link className="qk g-navy" href="/traps">
          <Icon name="bolt" />
          {trApp('examTraps', lang)}
          <small>
            {faNum(trapN, lang)} {trApp('notesUnit', lang)}
          </small>
        </Link>
        <Link className="qk g-ink" href="/list/unanswered">
          <Icon name="list" />
          {trApp('kindUnanswered', lang)}
          <small>
            {faNum(all.left, lang)} {trApp('questionsCountUnit', lang)}
          </small>
        </Link>
      </div>

      <h2 className="sechead">{trApp('navSessions', lang)}</h2>
      <SessGrid />

      {!isGuestMode && (
        <>
          <h2 className="sechead">
            {trApp('examFiles', lang)}{' '}
            <Link className="more" href="/exams">
              {trApp('fltAll', lang)}
            </Link>
          </h2>
          <ExamGrid />
        </>
      )}

      <FooterNote />
    </>
  );
}
