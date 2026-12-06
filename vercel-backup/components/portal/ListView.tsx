'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQnQ } from '@/lib/qnq-context';
import { faNum, trApp } from '@/lib/i18n';
import { statsFor } from '@/lib/qnq-utils';
import { Icon } from '@/components/ui/Icons';
import { FooterNote, GuestLockedView, KbHintBar, QuestionCard } from './QuestionCard';

interface ListViewProps {
  listKey: string;
}

const PAGE_SIZE = 30;

export function ListView({ listKey }: ListViewProps) {
  const {
    lang,
    st,
    byId,
    resolveList,
    isGuestMode,
    resetSectionList,
    savedCfg,
    setSavedCfg
  } = useQnQ();

  const normKey = listKey === 'saved' ? 'marked' : listKey;

  const [filter, setFilter] = useState<'all' | 'notes' | 'left' | 'ok' | 'no' | 'mk'>('all');
  const [sort, setSort] = useState<'orig' | 'rep'>('orig');
  const [shownCount, setShownCount] = useState<number>(PAGE_SIZE);

  if ((normKey === 'marked' || normKey === 'custom') && isGuestMode) {
    return (
      <>
        <GuestLockedView
          featureName={normKey === 'custom' ? trApp('navBuilder', lang) : trApp('navSaved', lang)}
        />
        <FooterNote />
      </>
    );
  }

  const r = resolveList(normKey);
  if (!r) {
    return (
      <div className="empty">
        <h2>{trApp('pageNotFound', lang)}</h2>
        <p>
          <Link className="btn" href="/">
            {trApp('backHome', lang)}
          </Link>
        </p>
      </div>
    );
  }

  const st0 = statsFor(r.ids, st.a);
  const metaTxt =
    lang === 'fa'
      ? `${faNum(r.ids.length, 'fa')} سؤال · ${faNum(st0.done, 'fa')} پاسخ‌داده‌شده · ${faNum(
          st0.ok,
          'fa'
        )} درست · ${faNum(st0.no, 'fa')} نادرست`
      : `${r.ids.length} questions · ${st0.done} answered · ${st0.ok} correct · ${st0.no} wrong`;

  const sortedIds = useMemo(() => {
    const arr = r.ids.slice();
    if (sort === 'rep') {
      arr.sort((a, b) => (byId[b]?.exams?.length || 0) - (byId[a]?.exams?.length || 0));
    }
    return arr;
  }, [r.ids, sort, byId]);

  const filterFn = (k: 'all' | 'notes' | 'left' | 'ok' | 'no' | 'mk') => {
    switch (k) {
      case 'notes':
        return (id: string) => !!(st.m[id] && st.m[id].n && st.m[id].n.trim());
      case 'left':
        return (id: string) => !st.a[id];
      case 'ok':
        return (id: string) => !!(st.a[id] && st.a[id].ok);
      case 'no':
        return (id: string) => !!(st.a[id] && !st.a[id].ok);
      case 'mk':
        return (id: string) => !!st.m[id];
      default:
        return () => true;
    }
  };

  const viewIds = sortedIds.filter(filterFn(filter));
  const showIds = viewIds.slice(0, shownCount);

  const filterTabs: ['all' | 'notes' | 'left' | 'ok' | 'no' | 'mk', string][] =
    normKey === 'marked'
      ? [
          ['all', trApp('fltAll', lang)],
          ['notes', trApp('fltNotes', lang)],
          ['left', trApp('fltLeft', lang)],
          ['ok', trApp('fltOk', lang)],
          ['no', trApp('fltNo', lang)]
        ]
      : isGuestMode
      ? [
          ['all', trApp('fltAll', lang)],
          ['left', trApp('fltLeft', lang)],
          ['ok', trApp('fltOk', lang)],
          ['no', trApp('fltNo', lang)]
        ]
      : [
          ['all', trApp('fltAll', lang)],
          ['left', trApp('fltLeft', lang)],
          ['ok', trApp('fltOk', lang)],
          ['no', trApp('fltNo', lang)],
          ['mk', trApp('fltMk', lang)]
        ];

  const showSess = !r.session;
  const inSaved = normKey === 'marked';

  return (
    <>
      <header className={`opener g-${r.color}`}>
        <i className="d1"></i>
        <i className="d2"></i>
        <i className="d3"></i>
        <i className="star"></i>
        <p className="eyebrow">{r.eyebrow}</p>
        <h1>{r.title}</h1>
        <p className="meta">{metaTxt}</p>
        {(!isGuestMode || st0.done > 0) && (
          <div className="actions">
            {!isGuestMode && (
              <Link className="btn" href={`/e/${r.key}`}>
                <Icon name="exam" /> {trApp('timedExamSection', lang)}
              </Link>
            )}
            {st0.done > 0 && (
              <button
                type="button"
                className="btn alt"
                onClick={() => resetSectionList(r.key)}
              >
                <Icon name="redo" /> {trApp('resetListBtn', lang)}
              </button>
            )}
          </div>
        )}
      </header>

      {r.session && r.session.blurb && (
        <details className={`blurb g-${r.color}`}>
          <summary>{trApp('aboutSession', lang)}</summary>
          <div dangerouslySetInnerHTML={{ __html: r.session.blurb }} />
        </details>
      )}

      {inSaved && (
        <section className="print-ctrl" style={{ marginBottom: '1rem' }}>
          <h3 style={{ margin: '0 0 .45rem', fontSize: '.95rem' }}>
            {trApp('savedDisplayHeading', lang)}
          </h3>
          <div className="seg" style={{ margin: 0 }}>
            <label>
              <input
                type="checkbox"
                checked={savedCfg.incQ}
                onChange={e => setSavedCfg(prev => ({ ...prev, incQ: e.target.checked }))}
              />{' '}
              {trApp('savedIncQ', lang)}
            </label>
            <label>
              <input
                type="checkbox"
                checked={savedCfg.incNote}
                onChange={e => setSavedCfg(prev => ({ ...prev, incNote: e.target.checked }))}
              />{' '}
              {trApp('savedIncNote', lang)}
            </label>
            <label>
              <input
                type="checkbox"
                checked={savedCfg.incAns}
                onChange={e => setSavedCfg(prev => ({ ...prev, incAns: e.target.checked }))}
              />{' '}
              {trApp('savedIncAns', lang)}
            </label>
            <label>
              <input
                type="checkbox"
                checked={savedCfg.incLesson}
                onChange={e => setSavedCfg(prev => ({ ...prev, incLesson: e.target.checked }))}
              />{' '}
              {trApp('savedIncLesson', lang)}
            </label>
          </div>
        </section>
      )}

      <KbHintBar />

      <div className="chips" role="tablist">
        {filterTabs.map(([k, lbl]) => {
          const count = sortedIds.filter(filterFn(k)).length;
          return (
            <button
              key={k}
              type="button"
              className={`chip${filter === k ? ' on' : ''}`}
              onClick={() => {
                setFilter(k);
                setShownCount(PAGE_SIZE);
              }}
            >
              {lbl}
              <span className="n">{faNum(count, lang)}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={`chip${sort === 'rep' ? ' on' : ''}`}
          title={trApp('sortRepTitle', lang)}
          onClick={() => {
            setSort(prev => (prev === 'rep' ? 'orig' : 'rep'));
            setShownCount(PAGE_SIZE);
          }}
        >
          {trApp('sortRep', lang)}
        </button>
      </div>

      {!viewIds.length ? (
        <div className="empty">
          {r.ids.length
            ? trApp('emptyFilter', lang)
            : normKey === 'marked'
            ? trApp('emptyMarked', lang)
            : normKey === 'wrong'
            ? trApp('emptyWrong', lang)
            : trApp('emptySection', lang)}
        </div>
      ) : (
        showIds.map(id => {
          const q = byId[id];
          if (!q) return null;
          const qnum = r.nums && r.nums[id] < 999 ? r.nums[id] : q.num;
          return (
            <QuestionCard
              key={id}
              q={q}
              mode="list"
              showSess={showSess}
              qnum={qnum}
              inSaved={inSaved}
            />
          );
        })
      )}

      {viewIds.length > showIds.length && (
        <div className="more">
          <button
            type="button"
            className="btn alt"
            onClick={() => setShownCount(prev => prev + PAGE_SIZE)}
          >
            {lang === 'fa'
              ? `نمایش ${faNum(
                  Math.min(PAGE_SIZE, viewIds.length - showIds.length),
                  'fa'
                )} سؤال بیشتر (${faNum(viewIds.length - showIds.length, 'fa')} باقی‌مانده)`
              : `Show ${Math.min(PAGE_SIZE, viewIds.length - showIds.length)} more (${
                  viewIds.length - showIds.length
                } left)`}
          </button>
        </div>
      )}
    </>
  );
}
