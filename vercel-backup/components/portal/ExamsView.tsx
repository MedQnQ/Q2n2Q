'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQnQ } from '@/lib/qnq-context';
import { faNum, trApp } from '@/lib/i18n';
import { fmtDur, fmtSec, pct, scoreOf, statsFor } from '@/lib/qnq-utils';
import { ArcGauge, Icon } from '@/components/ui/Icons';
import { FooterNote, GuestLockedView, KbHintBar, QuestionCard } from './QuestionCard';
import { ListView } from './ListView';

const RUN_PAGE_SIZE = 30;

export function ExamsIndexView() {
  const { lang, st, exams, byId, isGuestMode, startExam } = useQnQ();

  if (isGuestMode) {
    return (
      <>
        <GuestLockedView featureName={trApp('navExams', lang)} />
        <FooterNote />
      </>
    );
  }

  const past = st.att.slice().reverse();

  return (
    <>
      <header className="opener g-rust">
        <i className="d1"></i>
        <i className="d2"></i>
        <i className="d3"></i>
        <i className="star"></i>
        <p className="eyebrow">{trApp('examModeEyebrow', lang)}</p>
        <h1>{trApp('examFilesTitle', lang)}</h1>
        <p className="meta">{trApp('examFilesSub', lang)}</p>
      </header>

      <div className="examgrid">
        {exams.map(e => {
          const ids = e.items.map(i => i.id);
          const x = statsFor(ids, st.a);
          const at = st.att.filter(a => a.key === e.slug);
          const best = at.length ? Math.max(...at.map(a => scoreOf(a, byId).pct)) : null;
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
            <div key={e.slug} className={`ecard g-${e.color}`} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <Link href={`/e/${e.slug}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                  <h3>{e.name}</h3>
                </Link>
                <div className="sub">{trApp('examFile', lang)} · {lang === 'fa' ? `${faNum(ids.length, 'fa')} دقیقه` : `${ids.length} min`}</div>
                <div className="bar" aria-hidden="true">
                  <i style={{ width: `${pct(x.ok, x.total)}%` }}></i>
                </div>
                <div className="row">
                  <span>{rowLeft}</span>
                  <span>{rowRight}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '.45rem', flexWrap: 'wrap', marginTop: '.75rem', paddingTop: '.65rem', borderTop: '1px dashed var(--line)' }}>
                <button
                  type="button"
                  className="btn sm"
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => startExam(e.slug, false, ids.length * 60 * 1000)}
                >
                  <Icon name="play" fill /> {trApp('startTimedExam', lang)}
                </button>
                <Link
                  className="btn sm alt"
                  href={`/e/${e.slug}`}
                  style={{ justifyContent: 'center' }}
                >
                  {lang === 'fa' ? 'تنظیمات / تمرین' : 'Configure / Practice'}
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {past.length > 0 && (
        <>
          <h2 className="sechead">{trApp('pastAttempts', lang)}</h2>
          <div>
            {past.map(a => {
              const sc = scoreOf(a, byId);
              const dt = new Date(a.id).toLocaleDateString(
                lang === 'fa' ? 'fa-IR' : 'en-GB',
                { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
              );
              const durMs = a.dur || (a.sec ? a.sec * 1000 : 0);
              const scoreTxt =
                lang === 'fa'
                  ? `${faNum(sc.ok, 'fa')}/${faNum(sc.total, 'fa')} (${faNum(sc.pct, 'fa')}٪)`
                  : `${sc.ok}/${sc.total} (${sc.pct}%)`;

              return (
                <Link key={a.id} className="attrow" href={`/r/${a.id}`}>
                  <div>
                    <div className="t">{a.title || a.key}</div>
                    <div className="d">
                      {dt} · {fmtDur(durMs, lang)}
                    </div>
                  </div>
                  <span
                    className={`tag ${
                      sc.pct >= 70 ? 'ok' : sc.pct >= 50 ? 'gold' : 'bad'
                    }`}
                  >
                    {scoreTxt}
                  </span>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <FooterNote />
    </>
  );
}

export function ExamLandingView({ examKey }: { examKey: string }) {
  const { lang, st, byId, resolveList, isGuestMode, startExam } = useQnQ();
  const [mode, setMode] = useState<'choice' | 'practice'>('choice');
  const [shuffle, setShuffle] = useState(false);
  const [timeMode, setTimeMode] = useState<'auto' | 'custom' | 'free'>('auto');
  const [customMin, setCustomMin] = useState<number>(20);

  const r = resolveList(examKey);

  useEffect(() => {
    if (r && r.ids.length) {
      setCustomMin(r.ids.length);
    }
  }, [r?.key, r?.ids.length]);

  if (isGuestMode) {
    return (
      <>
        <GuestLockedView featureName={trApp('navExams', lang)} />
        <FooterNote />
      </>
    );
  }

  if (!r) {
    return (
      <div className="empty">
        <h2>{trApp('pageNotFound', lang)}</h2>
        <p>
          <Link className="btn" href="/exams">
            {trApp('examFilesTitle', lang)}
          </Link>
        </p>
      </div>
    );
  }

  if (mode === 'practice') {
    return <ListView listKey={examKey} />;
  }

  const past = st.att.filter(a => a.key === examKey).slice().reverse();
  const draft = st.draft && st.draft.key === examKey ? st.draft : null;

  const computedLimitMs =
    timeMode === 'auto'
      ? r.ids.length * 60 * 1000
      : timeMode === 'custom'
      ? Math.max(1, Number(customMin) || r.ids.length) * 60 * 1000
      : 0;

  return (
    <>
      <header className={`opener g-${r.color}`}>
        <i className="d1"></i>
        <i className="d2"></i>
        <i className="d3"></i>
        <i className="star"></i>
        <p className="eyebrow">{r.eyebrow}</p>
        <h1>{r.title}</h1>
        <p className="meta">
          {faNum(r.ids.length, lang)} {trApp('questionsCountUnit', lang)} · {trApp('chooseExamMode', lang)}
        </p>
      </header>

      {draft && (
        <div className="resume">
          <span>
            {trApp('unfinishedAttempt', lang)} ({faNum(Object.keys(draft.ans).length, lang)}/{faNum(draft.order.length, lang)}{' '}
            {trApp('answeredLower', lang)})
          </span>
          <Link className="btn sm" href={`/run/${examKey}`}>
            {trApp('resumeBtn', lang)}
          </Link>
        </div>
      )}

      <div className="modebox">
        <div className="mcard g-mustard">
          <h3>
            <Icon name="clock" /> {trApp('timedExamTitle', lang)}
          </h3>
          <p>{trApp('timedExamDesc', lang)}</p>

          <div style={{ margin: '.75rem 0', padding: '.7rem .8rem', background: 'var(--paper)', border: '2px solid var(--bd)' }}>
            <div style={{ fontSize: '.78rem', fontWeight: 800, marginBottom: '.45rem', color: 'var(--ink-2)' }}>
              {trApp('builderTimeMode', lang)}
            </div>
            <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className={`chip${timeMode === 'auto' ? ' on' : ''}`}
                onClick={() => setTimeMode('auto')}
              >
                {trApp('timeAuto', lang)} ({faNum(r.ids.length, lang)} {trApp('minUnit', lang)})
              </button>
              <button
                type="button"
                className={`chip${timeMode === 'custom' ? ' on' : ''}`}
                onClick={() => setTimeMode('custom')}
              >
                {trApp('timeCustom', lang)}
              </button>
              <button
                type="button"
                className={`chip${timeMode === 'free' ? ' on' : ''}`}
                onClick={() => setTimeMode('free')}
              >
                {trApp('timeFree', lang)}
              </button>
              {timeMode === 'custom' && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={customMin}
                    onChange={e => setCustomMin(Math.max(1, Number(e.target.value) || 1))}
                    style={{
                      width: '4.5rem',
                      height: '2rem',
                      border: '2px solid var(--bd)',
                      background: 'var(--card)',
                      color: 'var(--tx)',
                      padding: '0 .4rem',
                      fontFamily: 'var(--mono)',
                      fontWeight: 700,
                      textAlign: 'center'
                    }}
                  />
                  <span style={{ fontSize: '.78rem', fontWeight: 700 }}>{trApp('minUnit', lang)}</span>
                </div>
              )}
            </div>
          </div>

          <label className="chk">
            <input
              type="checkbox"
              checked={shuffle}
              onChange={e => setShuffle(e.target.checked)}
            />{' '}
            {trApp('shuffleOrder', lang)}
          </label>
          <div>
            <button
              type="button"
              id="start-timed-exam-btn"
              className="btn"
              onClick={() => startExam(examKey, shuffle, computedLimitMs)}
            >
              <Icon name="play" fill /> {trApp('startTimedExam', lang)}
            </button>
          </div>
        </div>

        <div className="mcard g-teal">
          <h3>
            <Icon name="book" /> {trApp('practiceModeTitle', lang)}
          </h3>
          <p>{trApp('practiceModeDesc', lang)}</p>
          <div>
            <button
              type="button"
              className="btn teal"
              onClick={() => setMode('practice')}
            >
              {trApp('openPracticeList', lang)}
            </button>
          </div>
        </div>
      </div>

      {past.length > 0 && (
        <>
          <h2 className="sechead">{trApp('yourAttempts', lang)}</h2>
          <div>
            {past.map(a => {
              const sc = scoreOf(a, byId);
              const dt = new Date(a.id).toLocaleDateString(
                lang === 'fa' ? 'fa-IR' : 'en-GB',
                { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
              );
              const durMs = a.dur || (a.sec ? a.sec * 1000 : 0);
              const scoreTxt =
                lang === 'fa'
                  ? `${faNum(sc.ok, 'fa')}/${faNum(sc.total, 'fa')} (${faNum(sc.pct, 'fa')}٪)`
                  : `${sc.ok}/${sc.total} (${sc.pct}%)`;

              return (
                <Link key={a.id} className="attrow" href={`/r/${a.id}`}>
                  <div>
                    <div className="t">{r.title}</div>
                    <div className="d">
                      {dt} · {fmtDur(durMs, lang)}
                    </div>
                  </div>
                  <span
                    className={`tag ${
                      sc.pct >= 70 ? 'ok' : sc.pct >= 50 ? 'gold' : 'bad'
                    }`}
                  >
                    {scoreTxt}
                  </span>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <FooterNote />
    </>
  );
}

export function ExamRunView({ examKey }: { examKey: string }) {
  const {
    lang,
    st,
    byId,
    resolveList,
    isGuestMode,
    startExam,
    finishExam,
    recordRunPacing,
    setActiveQId
  } = useQnQ();

  const [shownCount, setShownCount] = useState<number>(RUN_PAGE_SIZE);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const autoFinishedRef = useRef<boolean>(false);
  const initializedKeyRef = useRef<string | null>(null);

  const r = useMemo(() => resolveList(examKey), [resolveList, examKey, st.custom, st.draft]);

  useEffect(() => {
    if (isGuestMode) return;
    if ((!st.draft || st.draft.key !== examKey) && initializedKeyRef.current !== examKey) {
      initializedKeyRef.current = examKey;
      if (r && r.ids.length) {
        startExam(examKey, false, r.limitMs != null ? r.limitMs : r.ids.length * 60 * 1000);
      }
    }
  }, [examKey, isGuestMode, r, st.draft, startExam]);

  useEffect(() => {
    autoFinishedRef.current = false;
    setNowMs(Date.now());
    const t = setInterval(() => {
      setNowMs(Date.now());
      recordRunPacing();
    }, 1000);
    return () => clearInterval(t);
  }, [examKey, recordRunPacing]);

  useEffect(() => {
    const d = st.draft;
    if (!d || d.key !== examKey || !d.limitMs || d.limitMs <= 0) return;
    const elapsed = Math.max(0, nowMs - d.t0);
    const remMs = Math.max(0, d.limitMs - elapsed);
    if (remMs <= 0 && !autoFinishedRef.current) {
      autoFinishedRef.current = true;
      finishExam(true);
    }
  }, [nowMs, st.draft, examKey, finishExam]);

  if (isGuestMode) {
    return (
      <>
        <GuestLockedView featureName={trApp('timedExamTitle', lang)} />
        <FooterNote />
      </>
    );
  }

  const d = st.draft && st.draft.key === examKey ? st.draft : null;

  if (!d && (!r || !r.ids.length)) {
    return (
      <div className="empty">
        <h2>{trApp('pageNotFound', lang)}</h2>
        <p>
          <Link className="btn" href="/exams">
            {trApp('examFilesTitle', lang)}
          </Link>
        </p>
      </div>
    );
  }

  if (!d) {
    return <div className="empty">Preparing exam...</div>;
  }

  const order = d.order;
  const total = order.length;
  const doneCnt = Object.keys(d.ans).length;
  const elapsed = Math.max(0, nowMs - d.t0);
  const limitMs = d.limitMs || 0;
  const remMs = limitMs > 0 ? Math.max(0, limitMs - elapsed) : 0;
  const timerText = limitMs > 0 ? fmtDur(remMs, lang) : fmtDur(elapsed, lang);
  const isLowTime = limitMs > 0 && remMs < 60000;

  const showIds = order.slice(0, shownCount);
  const showSess = !(r?.session);

  return (
    <>
      <div className="exam-bar" id="exam-run-bar">
        <div>
          <div style={{ fontWeight: 700, fontSize: '.92rem' }}>{d.title || r?.title || examKey}</div>
          <div className="prog">
            {faNum(doneCnt, lang)} / {faNum(total, lang)} {trApp('answeredLower', lang)}
          </div>
        </div>
        <div
          className="timer"
          id="etimer"
          style={isLowTime ? { background: 'var(--rust)', color: '#fff' } : undefined}
        >
          <Icon name="clock" /> {timerText}
        </div>
        <button
          type="button"
          id="finish-exam-btn"
          className="btn sm rust"
          onClick={() => finishExam(false)}
        >
          <Icon name="flag" /> {trApp('finishExamBtn', lang)}
        </button>
      </div>

      {/* Question Navigator Strip */}
      <div
        style={{
          display: 'flex',
          gap: '.35rem',
          flexWrap: 'wrap',
          padding: '.65rem .8rem',
          marginBottom: '.85rem',
          background: 'var(--card)',
          border: '2px solid var(--bd)',
          boxShadow: '3px 3px 0 var(--sh)'
        }}
      >
        {order.map((qid, idx) => {
          const isAnswered = d.ans[qid] != null;
          return (
            <button
              key={qid}
              type="button"
              onClick={() => {
                if (idx >= shownCount) {
                  setShownCount(Math.min(order.length, idx + RUN_PAGE_SIZE));
                }
                setTimeout(() => {
                  const el = document.getElementById('q-' + qid);
                  if (el) {
                    setActiveQId(qid);
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                }, 30);
              }}
              style={{
                minWidth: '2rem',
                height: '1.85rem',
                padding: '0 .35rem',
                border: '2px solid var(--bd)',
                background: isAnswered ? 'var(--teal)' : 'var(--paper)',
                color: isAnswered ? '#fff' : 'var(--tx)',
                fontFamily: 'var(--mono)',
                fontSize: '.76rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
              title={lang === 'fa' ? `سؤال ${faNum(idx + 1, 'fa')}` : `Question ${idx + 1}`}
            >
              {faNum(idx + 1, lang)}
            </button>
          );
        })}
      </div>

      <KbHintBar />

      <div id="qwrap">
        {showIds.map((id, i) => {
          const q = byId[id];
          if (!q) return null;
          const qnum = d.nums && d.nums[id] < 999 ? d.nums[id] : i + 1;
          return (
            <QuestionCard
              key={id}
              q={q}
              mode="run"
              choice={d.ans[id]}
              showSess={showSess}
              qnum={qnum}
            />
          );
        })}
      </div>

      {order.length > showIds.length && (
        <div className="more">
          <button
            type="button"
            className="btn alt"
            onClick={() => setShownCount(prev => prev + RUN_PAGE_SIZE)}
          >
            {lang === 'fa'
              ? `نمایش ${faNum(
                  Math.min(RUN_PAGE_SIZE, order.length - showIds.length),
                  'fa'
                )} سؤال بیشتر (${faNum(order.length - showIds.length, 'fa')} باقی‌مانده)`
              : `Show ${Math.min(RUN_PAGE_SIZE, order.length - showIds.length)} more (${
                  order.length - showIds.length
                } left)`}
          </button>
        </div>
      )}

      <div className="more" style={{ marginTop: '1.2rem' }}>
        <button
          type="button"
          className="btn rust"
          onClick={() => finishExam(false)}
        >
          <Icon name="flag" /> {trApp('finishGradeBtn', lang)}
        </button>
      </div>
    </>
  );
}

export function ExamResultView({ attemptId }: { attemptId: string }) {
  const {
    lang,
    st,
    byId,
    sessById,
    isGuestMode,
    startExam,
    markMistakesFromAttempt
  } = useQnQ();

  const [filter, setFilter] = useState<'all' | 'no' | 'ok' | 'blank'>('all');
  const [shownCount, setShownCount] = useState<number>(RUN_PAGE_SIZE);

  if (isGuestMode) {
    return (
      <>
        <GuestLockedView featureName={trApp('navExams', lang)} />
        <FooterNote />
      </>
    );
  }

  const at = st.att.find(a => String(a.id) === String(attemptId));
  if (!at) {
    return <div className="empty">{trApp('attemptNotFound', lang)}</div>;
  }

  const sc = scoreOf(at, byId);
  const netPct = sc.total
    ? Math.max(-33, Math.round(((sc.ok - sc.no / 3) / sc.total) * 100))
    : 0;
  const durMs = at.dur || (at.sec ? at.sec * 1000 : 0);
  const avgSec = sc.total ? Math.round(durMs / 1000 / sc.total) : 0;
  const col = sc.pct >= 70 ? 'teal' : sc.pct >= 50 ? 'mustard' : 'rust';

  const bySess: Record<string, { tot: number; ok: number; no: number; bl: number }> = {};
  at.order.forEach(qId => {
    const q = byId[qId];
    if (!q) return;
    if (!bySess[q.session]) {
      bySess[q.session] = { tot: 0, ok: 0, no: 0, bl: 0 };
    }
    const s = bySess[q.session];
    s.tot++;
    const c = at.ans[qId];
    if (c == null) s.bl++;
    else if (c === q.answer) s.ok++;
    else s.no++;
  });

  const filterFn = (k: 'all' | 'no' | 'ok' | 'blank') => {
    switch (k) {
      case 'no':
        return (id: string) => at.ans[id] !== byId[id]?.answer;
      case 'ok':
        return (id: string) => at.ans[id] === byId[id]?.answer;
      case 'blank':
        return (id: string) => at.ans[id] == null;
      default:
        return () => true;
    }
  };

  const viewIds = at.order.filter(id => byId[id] && filterFn(filter)(id));
  const showIds = viewIds.slice(0, shownCount);

  return (
    <>
      <div className="res-hero">
        <div
          className="score-ring"
          style={{
            background: `var(--${col}-s)`,
            color: `var(--${col})`
          }}
        >
          <div className="big">
            {faNum(sc.pct, lang)}
            {lang === 'fa' ? '٪' : '%'}
          </div>
          <div className="of">
            {faNum(sc.ok, lang)} / {faNum(sc.total, lang)}
          </div>
        </div>
        <div>
          <p className="eyebrow">{trApp('examResultEyebrow', lang)}</p>
          <h1 style={{ fontSize: '1.5rem', margin: '.2rem 0 .4rem' }}>
            {at.title || at.key}
          </h1>
          <p style={{ color: 'var(--ink-2)', fontSize: '.9rem' }}>
            {lang === 'fa' ? (
              <>
                <b>{faNum(sc.ok, 'fa')}</b> درست · <b>{faNum(sc.no, 'fa')}</b> نادرست ·{' '}
                <b>{faNum(sc.blank, 'fa')}</b> نزده · زمان کل:{' '}
                <b>{fmtDur(durMs, 'fa')}</b>
              </>
            ) : (
              <>
                <b>{sc.ok}</b> correct · <b>{sc.no}</b> wrong · <b>{sc.blank}</b> blank ·
                Time: <b>{fmtDur(durMs, 'en')}</b>
              </>
            )}
          </p>
          <div
            style={{
              marginTop: '.8rem',
              display: 'flex',
              gap: '.5rem',
              flexWrap: 'wrap'
            }}
          >
            <button
              type="button"
              className="btn sm"
              onClick={() => startExam(at.key, false)}
            >
              <Icon name="redo" /> {trApp('retakeExam', lang)}
            </button>
            <button
              type="button"
              className="btn sm alt"
              onClick={() => markMistakesFromAttempt(at.id)}
            >
              <Icon name="star" /> {trApp('bookmarkMistakes', lang)}
            </button>
            <Link
              className="btn sm alt"
              href={at.key === 'custom' ? '/builder' : `/e/${at.key}`}
            >
              {trApp('backBtn', lang)}
            </Link>
          </div>
        </div>
      </div>

      <div className="stats stats-result-5">
        <div className="stat g-teal">
          <div className="v">
            {faNum(sc.pct, lang)}
            {lang === 'fa' ? '٪' : '%'}
          </div>
          <div className="l">{trApp('rawScore', lang)}</div>
        </div>
        <div className="stat g-mustard">
          <div className="v">
            {faNum(netPct, lang)}
            {lang === 'fa' ? '٪' : '%'}
          </div>
          <div className="l">{trApp('netScore', lang)}</div>
        </div>
        <div className="stat g-navy">
          <div className="v">{fmtSec(avgSec, lang)}</div>
          <div className="l">{trApp('avgTimePerQ', lang)}</div>
        </div>
        <div className="stat g-rust">
          <div className="v">{faNum(sc.no + sc.blank, lang)}</div>
          <div className="l">{trApp('toReviewStat', lang)}</div>
        </div>
        <ArcGauge
          pctVal={sc.pct}
          doneCount={sc.ok}
          totalCount={sc.total}
          labelText={trApp('rawScore', lang)}
          colorCls={`g-${col}`}
          lang={lang}
        />
      </div>

      {Object.keys(bySess).length > 1 && (
        <section className="res-bd">
          <h3>{trApp('breakdownBySession', lang)}</h3>
          {Object.keys(bySess).map(sid => {
            const s = sessById[sid];
            const b = bySess[sid];
            const p = pct(b.ok, b.tot);
            return (
              <div key={sid} className="bd-row">
                <div className="t">{s ? s.title : sid}</div>
                <div className="bar">
                  <i style={{ width: `${p}%` }}></i>
                </div>
                <div className="n">
                  {faNum(b.ok, lang)}/{faNum(b.tot, lang)} ({faNum(p, lang)}
                  {lang === 'fa' ? '٪' : '%'})
                </div>
              </div>
            );
          })}
        </section>
      )}

      <div className="chips">
        {(
          [
            ['all', trApp('fltAll', lang), at.order.length],
            ['no', trApp('wrongPlusBlank', lang), sc.no + sc.blank],
            ['ok', trApp('fltOk', lang), sc.ok],
            ['blank', trApp('blankFilter', lang), sc.blank]
          ] as ['all' | 'no' | 'ok' | 'blank', string, number][]
        ).map(([k, lbl, cnt]) => (
          <button
            key={k}
            type="button"
            className={`chip${filter === k ? ' on' : ''}`}
            onClick={() => {
              setFilter(k);
              setShownCount(RUN_PAGE_SIZE);
            }}
          >
            {lbl}
            <span className="n">{faNum(cnt, lang)}</span>
          </button>
        ))}
      </div>

      <div id="qwrap">
        {showIds.map((id, i) => {
          const q = byId[id];
          if (!q) return null;
          return (
            <QuestionCard
              key={id}
              q={q}
              mode="review"
              choice={at.ans[id]}
              paceMs={at.qtime ? at.qtime[id] : null}
              showSess
              qnum={i + 1}
            />
          );
        })}
      </div>

      {viewIds.length > showIds.length && (
        <div className="more">
          <button
            type="button"
            className="btn alt"
            onClick={() => setShownCount(prev => prev + RUN_PAGE_SIZE)}
          >
            {lang === 'fa'
              ? `نمایش ${faNum(
                  Math.min(RUN_PAGE_SIZE, viewIds.length - showIds.length),
                  'fa'
                )} سؤال بیشتر (${faNum(viewIds.length - showIds.length, 'fa')} باقی‌مانده)`
              : `Show ${Math.min(
                  RUN_PAGE_SIZE,
                  viewIds.length - showIds.length
                )} more (${viewIds.length - showIds.length} left)`}
          </button>
        </div>
      )}
    </>
  );
}

export const ExamsPageView = ExamsIndexView;
