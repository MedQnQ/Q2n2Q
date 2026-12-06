'use client';

import React, { useCallback } from 'react';
import { useQnQ } from '@/lib/qnq-context';
import { faNum, trApp } from '@/lib/i18n';
import { Icon } from '@/components/ui/Icons';
import { FooterNote, GuestLockedView } from './QuestionCard';
import { QuestionItem } from '@/lib/types';

export function BuilderView() {
  const {
    qdata,
    lang,
    st,
    sessQs,
    bldr,
    setBldr,
    launchCustomQuiz,
    isGuestMode
  } = useQnQ();

  const sessions = qdata?.sessions || [];
  const qs = qdata?.questions || [];
  const sessSet = new Set(bldr.sess);

  const filterFn = useCallback(
    (type: string) => {
      switch (type) {
        case 'left':
          return (q: QuestionItem) => !st.a[q.id];
        case 'wrong':
          return (q: QuestionItem) => !!(st.a[q.id] && !st.a[q.id].ok);
        case 'marked':
          return (q: QuestionItem) => !!st.m[q.id];
        case 'wrong_left':
          return (q: QuestionItem) => !st.a[q.id] || !st.a[q.id].ok;
        case 'wrong_marked':
          return (q: QuestionItem) => !!(st.a[q.id] && !st.a[q.id].ok) || !!st.m[q.id];
        case 'repeated':
          return (q: QuestionItem) => (q.exams || []).length >= 3;
        default:
          return () => true;
      }
    },
    [st.a, st.m]
  );

  const getBldrPool = useCallback(
    (typeOverride?: string) => {
      const fn = filterFn(typeOverride || bldr.type);
      return qs.filter(q => sessSet.has(q.session) && fn(q));
    },
    [qs, bldr.type, filterFn, sessSet]
  );

  if (isGuestMode) {
    return (
      <>
        <GuestLockedView featureName={trApp('navBuilder', lang)} />
        <FooterNote />
      </>
    );
  }

  const pool = getBldrPool();
  const maxN = pool.length;
  const chosenN = maxN ? Math.min(Math.max(1, bldr.count || 20), maxN) : 0;
  const effMin =
    bldr.timeMode === 'auto'
      ? chosenN
      : bldr.timeMode === 'custom'
      ? Math.max(1, Number(bldr.customMin) || chosenN)
      : 0;

  const types: [string, string][] = [
    ['all', trApp('bldrTypeAll', lang)],
    ['left', trApp('bldrTypeLeft', lang)],
    ['wrong', trApp('bldrTypeWrong', lang)],
    ['marked', trApp('bldrTypeMarked', lang)],
    ['wrong_left', trApp('bldrTypeWrongLeft', lang)],
    ['wrong_marked', trApp('bldrTypeWrongMarked', lang)],
    ['repeated', trApp('bldrTypeRepeated', lang)]
  ];

  const presets = [10, 20, 30, 50, maxN].filter(
    (v, i, a) => v > 0 && v <= maxN && a.indexOf(v) === i
  );

  const toggleSess = (sid: string) => {
    setBldr(prev => {
      const has = prev.sess.includes(sid);
      return {
        ...prev,
        sess: has ? prev.sess.filter(x => x !== sid) : [...prev.sess, sid]
      };
    });
  };

  return (
    <>
      <header className="opener g-teal">
        <i className="d1"></i>
        <i className="d2"></i>
        <i className="d3"></i>
        <i className="star"></i>
        <p className="eyebrow">{trApp('builderEyebrow', lang)}</p>
        <h1>{trApp('builderTitle', lang)}</h1>
        <p className="meta">{trApp('builderIntro', lang)}</p>
      </header>

      {/* 1. Sessions */}
      <section className="bldr-box">
        <h2>
          <span>
            {trApp('bldrStepSessions', lang)} ({faNum(bldr.sess.length, lang)}/
            {faNum(sessions.length, lang)})
          </span>
          <span style={{ display: 'flex', gap: '.4rem' }}>
            <button
              type="button"
              className="btn sm alt"
              onClick={() =>
                setBldr(prev => ({ ...prev, sess: sessions.map(s => s.id) }))
              }
            >
              {trApp('bldrSelectAll', lang)}
            </button>
            <button
              type="button"
              className="btn sm alt"
              onClick={() => setBldr(prev => ({ ...prev, sess: [] }))}
            >
              {trApp('bldrClearAll', lang)}
            </button>
          </span>
        </h2>
        <div className="bldr-sgrid">
          {sessions.map(s => {
            const sQs = sessQs(s.id);
            const checked = sessSet.has(s.id);
            const qTxt =
              lang === 'fa'
                ? `${faNum(sQs.length, 'fa')} سؤال`
                : `${sQs.length} questions`;
            return (
              <label key={s.id} className="bldr-scard">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSess(s.id)}
                />
                <span className="inf">
                  <span className="ey">{s.eyebrow}</span>
                  <span className="ti">{s.title}</span>
                  <span className="cn">{qTxt}</span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* 2. Question Type */}
      <section className="bldr-box">
        <h2>{trApp('bldrStepType', lang)}</h2>
        <div className="chips">
          {types.map(([k, lbl]) => {
            const c = getBldrPool(k).length;
            return (
              <button
                key={k}
                type="button"
                className={`chip${bldr.type === k ? ' on' : ''}`}
                onClick={() => setBldr(prev => ({ ...prev, type: k }))}
              >
                {lbl}
                <span className="n">{faNum(c, lang)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Question Count */}
      <section className="bldr-box">
        <h2>
          <span>{trApp('bldrStepCount', lang)}</span>
          <span className="stnote">
            {faNum(maxN, lang)} {trApp('bldrMaxAvail', lang)}
          </span>
        </h2>
        <div className="chips">
          {presets.map(n => (
            <button
              key={n}
              type="button"
              className={`chip${chosenN === n ? ' on' : ''}`}
              onClick={() => setBldr(prev => ({ ...prev, count: n }))}
            >
              {n === maxN
                ? lang === 'fa'
                  ? `همه (${faNum(n, 'fa')})`
                  : `All (${n})`
                : faNum(n, lang)}
            </button>
          ))}
        </div>
        <div className="bldr-num-row">
          <input
            type="number"
            id="bldr-cnt-num"
            className="bldr-num-input"
            min={1}
            max={Math.max(1, maxN)}
            value={chosenN}
            disabled={!maxN}
            onChange={e =>
              setBldr(prev => ({
                ...prev,
                count: Math.max(1, parseInt(e.target.value, 10) || 1)
              }))
            }
          />
          <input
            type="range"
            id="bldr-cnt-range"
            style={{ flex: 1, minWidth: '10rem', accentColor: 'var(--teal)' }}
            min={1}
            max={Math.max(1, maxN)}
            value={chosenN}
            disabled={!maxN}
            onChange={e =>
              setBldr(prev => ({
                ...prev,
                count: Math.max(1, parseInt(e.target.value, 10) || 1)
              }))
            }
          />
        </div>
      </section>

      {/* 4. Time Limit & Shuffle */}
      <section className="bldr-box">
        <h2>{trApp('bldrStepTime', lang)}</h2>
        <div className="seg">
          <label>
            <input
              type="radio"
              name="bldr-time"
              value="auto"
              checked={bldr.timeMode === 'auto'}
              onChange={() => setBldr(prev => ({ ...prev, timeMode: 'auto' }))}
            />{' '}
            {trApp('bldrTimeAuto', lang)}
          </label>
          <label>
            <input
              type="radio"
              name="bldr-time"
              value="free"
              checked={bldr.timeMode === 'free'}
              onChange={() => setBldr(prev => ({ ...prev, timeMode: 'free' }))}
            />{' '}
            {trApp('bldrTimeFree', lang)}
          </label>
          <label>
            <input
              type="radio"
              name="bldr-time"
              value="custom"
              checked={bldr.timeMode === 'custom'}
              onChange={() => setBldr(prev => ({ ...prev, timeMode: 'custom' }))}
            />{' '}
            {trApp('bldrTimeCustom', lang)}
            <input
              type="number"
              id="bldr-custom-min"
              className="bldr-num-input"
              style={{ width: '4.2rem', height: '1.9rem', fontSize: '.9rem' }}
              min={1}
              max={300}
              value={bldr.customMin}
              onChange={e =>
                setBldr(prev => ({
                  ...prev,
                  timeMode: 'custom',
                  customMin: Math.max(1, parseInt(e.target.value, 10) || 20)
                }))
              }
            />
          </label>
        </div>
        <div className="seg" style={{ marginTop: '.6rem' }}>
          <label>
            <input
              type="checkbox"
              id="bldr-shuffle"
              checked={bldr.shuffle}
              onChange={e =>
                setBldr(prev => ({ ...prev, shuffle: e.target.checked }))
              }
            />{' '}
            {trApp('shuffleOrder', lang)}
          </label>
        </div>
      </section>

      {/* Summary & Launch */}
      {!maxN ? (
        <div className="empty">{trApp('bldrNoMatch', lang)}</div>
      ) : (
        <div className="bldr-summary">
          <div>
            <div className="cnt-big">
              {lang === 'fa'
                ? `${faNum(chosenN, 'fa')} سؤال از ${faNum(
                    bldr.sess.length,
                    'fa'
                  )} جلسه` +
                  (effMin > 0
                    ? ` · زمان: ${faNum(effMin, 'fa')} دقیقه`
                    : ' · بدون محدودیت زمان')
                : `${chosenN} questions from ${bldr.sess.length} session(s)` +
                  (effMin > 0 ? ` · Time: ${effMin} min` : ' · Unlimited time')}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn teal"
              onClick={() => launchCustomQuiz('timed')}
            >
              <Icon name="play" fill /> {trApp('bldrStartTimed', lang)}
            </button>
            <button
              type="button"
              className="btn alt"
              onClick={() => launchCustomQuiz('practice')}
            >
              <Icon name="list" /> {trApp('bldrStartPractice', lang)}
            </button>
          </div>
        </div>
      )}

      <FooterNote />
    </>
  );
}
