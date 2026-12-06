'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQnQ } from '@/lib/qnq-context';
import { faNum, trApp, trAuth } from '@/lib/i18n';
import { escHtml, normSearchText, safeConfirm, stripHtml } from '@/lib/qnq-utils';
import { Icon } from '@/components/ui/Icons';
import { FooterNote, KbHintBar, QuestionCard } from './QuestionCard';
import { SessGrid } from './HomeView';
import { QuestionItem } from '@/lib/types';

export function SessionsPageView() {
  const { lang } = useQnQ();
  return (
    <>
      <h1 className="sechead" style={{ marginTop: 0 }}>
        {trApp('navSessions', lang)}
      </h1>
      <SessGrid />
      <FooterNote />
    </>
  );
}

export function TrapsPageView() {
  const { qdata, lang, sessById } = useQnQ();
  const [trapF, setTrapF] = useState<string>('all');
  const [trapShown, setTrapShown] = useState<number>(30);

  const qs = qdata?.questions || [];
  const sessions = qdata?.sessions || [];

  const items = useMemo(() => {
    const arr: { q: QuestionItem; t: string }[] = [];
    qs.forEach(q => {
      (q.traps || []).forEach(trp => arr.push({ q, t: trp }));
    });
    return arr;
  }, [qs]);

  const withTrap = sessions.filter(s => items.some(x => x.q.session === s.id));
  const view = items.filter(x => trapF === 'all' || x.q.session === trapF);
  const qSetSize = new Set(items.map(x => x.q.id)).size;

  const metaTxt =
    lang === 'fa'
      ? `${faNum(items.length, 'fa')} نکته از ${faNum(
          qSetSize,
          'fa'
        )} سؤال — نکاتی که معمولاً داوطلبان در آن‌ها به دام می‌افتند.`
      : `${items.length} notes from ${qSetSize} questions — the things people usually get wrong.`;

  const qLabel = (q: QuestionItem) => {
    const s = sessById[q.session];
    return `${s ? s.eyebrow : q.session} · ${trApp('qShortPrefix', lang)}${faNum(q.num, lang)}`;
  };

  return (
    <>
      <header className="opener g-rust">
        <i className="d1"></i>
        <i className="d2"></i>
        <i className="d3"></i>
        <p className="eyebrow">{trApp('quickReview', lang)}</p>
        <h1>{trApp('examTraps', lang)}</h1>
        <p className="meta">{metaTxt}</p>
      </header>

      <div className="chips">
        <button
          type="button"
          className={`chip${trapF === 'all' ? ' on' : ''}`}
          onClick={() => {
            setTrapF('all');
            setTrapShown(30);
          }}
        >
          {trApp('fltAll', lang)}
          <span className="n">{faNum(items.length, lang)}</span>
        </button>
        {withTrap.map(s => (
          <button
            key={s.id}
            type="button"
            className={`chip${trapF === s.id ? ' on' : ''}`}
            onClick={() => {
              setTrapF(s.id);
              setTrapShown(30);
            }}
          >
            {s.eyebrow}
            <span className="n">
              {faNum(items.filter(x => x.q.session === s.id).length, lang)}
            </span>
          </button>
        ))}
      </div>

      {view.slice(0, trapShown).map(({ q, t: trp }, idx) => {
        const sColor = sessById[q.session]?.color || 'navy';
        const cleanTrap = trp.replace(/^<span class="tag">[^<]*<\/span>/, '');
        return (
          <div key={`${q.id}-${idx}`} className={`trapitem g-${sColor}`}>
            <div className="trap">
              <span className="tag">{trApp('examTrapTag', lang)}</span>
              <span dangerouslySetInnerHTML={{ __html: cleanTrap }} />
            </div>
            <div className="qtt">
              {qLabel(q)} — {stripHtml(q.text).slice(0, 110)}…{' '}
              <Link className="xref" href={`/q/${q.id}`}>
                {trApp('goToQuestion', lang)}
              </Link>
            </div>
          </div>
        );
      })}

      {view.length > trapShown && (
        <div className="more">
          <button
            type="button"
            className="btn alt"
            onClick={() => setTrapShown(prev => prev + 30)}
          >
            {lang === 'fa'
              ? `نمایش بیشتر (${faNum(view.length - trapShown, 'fa')} باقی‌مانده)`
              : `Show more (${view.length - trapShown} left)`}
          </button>
        </div>
      )}
    </>
  );
}

function highlightSnippet(
  raw: string,
  norm: string,
  toks: string[],
  from: number,
  len: number
) {
  const s = Math.max(0, from - 40);
  const e = Math.min(raw.length, from + len + 80);
  const seg = raw.slice(s, e);
  const ns = norm.slice(s, e);
  const spans: [number, number][] = [];
  toks.forEach(tk => {
    let i = 0;
    while ((i = ns.indexOf(tk, i)) >= 0) {
      spans.push([i, i + tk.length]);
      i += tk.length;
    }
  });
  spans.sort((a, b) => a[0] - b[0]);
  let out = '';
  let p = 0;
  spans.forEach(([a, b]) => {
    if (a < p) return;
    out += escHtml(seg.slice(p, a)) + '<mark>' + escHtml(seg.slice(a, b)) + '</mark>';
    p = b;
  });
  return (
    (s > 0 ? '… ' : '') +
    out +
    escHtml(seg.slice(p)) +
    (e < raw.length ? ' …' : '')
  );
}

export function SearchPageView({ initialQuery = '' }: { initialQuery?: string }) {
  const { qdata, lang, sessById } = useQnQ();
  const qs = (initialQuery || '').trim();

  const idx = useMemo(() => {
    const questions = qdata?.questions || [];
    return questions.map(q => {
      const f = {
        t: stripHtml((q.text || '') + ' ' + (q.opts || []).join(' ')),
        e: stripHtml((q.explain || '') + ' ' + (q.flag || '')),
        l: stripHtml((q.lesson || '') + ' ' + (q.steps || ''))
      };
      return {
        q,
        f,
        n: {
          t: normSearchText(f.t),
          e: normSearchText(f.e),
          l: normSearchText(f.l)
        }
      };
    });
  }, [qdata]);

  const toks = useMemo(
    () => normSearchText(qs).split(/\s+/).filter(Boolean),
    [qs]
  );

  const res = useMemo(() => {
    if (!toks.length) return [];
    const matches: {
      x: (typeof idx)[number];
      sc: number;
      where: 't' | 'e' | 'l';
      pos: number;
    }[] = [];

    idx.forEach(x => {
      let sc = 0;
      let where: 't' | 'e' | 'l' | null = null;
      let pos = 0;
      const weights: ['t' | 'e' | 'l', number][] = [
        ['t', 5],
        ['e', 3],
        ['l', 1]
      ];
      for (const [k, w] of weights) {
        const n = x.n[k];
        if (toks.every(tk => n.indexOf(tk) >= 0)) {
          sc += w;
          if (!where) {
            where = k;
            pos = n.indexOf(toks[0]);
          }
        }
      }
      if (!sc) {
        const all = x.n.t + ' ' + x.n.e + ' ' + x.n.l;
        if (toks.every(tk => all.indexOf(tk) >= 0)) {
          sc = 0.5;
          for (const k of ['t', 'e', 'l'] as const) {
            const p = x.n[k].indexOf(toks[0]);
            if (p >= 0) {
              where = k;
              pos = p;
              break;
            }
          }
        }
      }
      if (sc) matches.push({ x, sc, where: where || 't', pos });
    });

    matches.sort(
      (a, b) =>
        b.sc - a.sc ||
        a.x.q.id.localeCompare(b.x.q.id, 'en', { numeric: true })
    );
    return matches;
  }, [idx, toks]);

  const qLabel = (q: QuestionItem) => {
    const s = sessById[q.session];
    return `${s ? s.eyebrow : q.session} · ${trApp('qShortPrefix', lang)}${faNum(q.num, lang)}`;
  };

  return (
    <>
      <h1 className="sechead" style={{ marginTop: 0 }}>
        {trApp('searchHeading', lang)}
      </h1>
      {!qs ? (
        <div className="empty">{trApp('searchEmpty', lang)}</div>
      ) : (
        <>
          <p>
            {lang === 'fa'
              ? `${faNum(res.length, 'fa')} نتیجه برای «${qs}»`
              : `${res.length} results for “${qs}”`}
          </p>
          {res.slice(0, 60).map(r => {
            const q = r.x.q;
            const f = r.x.f[r.where];
            const n = r.x.n[r.where];
            const whereLbl = {
              t: trApp('whereQ', lang),
              e: trApp('whereA', lang),
              l: trApp('whereL', lang)
            }[r.where];
            const sColor = sessById[q.session]?.color || 'navy';

            return (
              <Link key={q.id} className={`hit g-${sColor}`} href={`/q/${q.id}`}>
                <b>{qLabel(q)}</b>{' '}
                <span style={{ color: 'var(--muted)', fontSize: '.8rem' }}>
                  {whereLbl}
                </span>
                <div className="qtt" style={{ fontSize: '.9rem' }}>
                  {stripHtml(q.text).slice(0, 120)}
                </div>
                <div
                  className="snip"
                  dangerouslySetInnerHTML={{
                    __html: highlightSnippet(f, n, toks, r.pos, toks[0].length)
                  }}
                />
              </Link>
            );
          })}
          {res.length > 60 && (
            <p className="stnote">{trApp('first60Note', lang)}</p>
          )}
        </>
      )}
    </>
  );
}

export function SingleQuestionView({ qId }: { qId: string }) {
  const { qdata, lang, byId, sessById, sessQs } = useQnQ();
  const qs = qdata?.questions || [];
  const q = byId[qId];

  if (!q) {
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

  const sib = q.full
    ? qs.filter(x => x.full).sort((a, b) => a.num - b.num)
    : sessQs(q.session);
  const i = sib.findIndex(x => x.id === q.id);
  const sess = sessById[q.session];

  return (
    <>
      <p>
        <Link className="xref" href={`/s/${q.session}`}>
          {trApp('backArrow', lang)} {sess ? `${sess.eyebrow} · ${sess.title}` : q.session}
        </Link>
      </p>
      <KbHintBar />
      <QuestionCard q={q} mode="list" showSess={true} />
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '.6rem',
          marginTop: '1rem'
        }}
      >
        {i > 0 ? (
          <Link className="btn alt" id="single-prev" href={`/q/${sib[i - 1].id}`}>
            {trApp('prevBtn', lang)}
          </Link>
        ) : (
          <span></span>
        )}
        {i < sib.length - 1 ? (
          <Link className="btn" id="single-next" href={`/q/${sib[i + 1].id}`}>
            {trApp('nextBtn', lang)}
          </Link>
        ) : null}
      </div>
    </>
  );
}

export function SettingsPageView() {
  const {
    bootStatus,
    course,
    qdata,
    lang,
    pageDir,
    qDir,
    prefs,
    setPageDir,
    setQDir,
    updatePrefs,
    setSwitchModalOpen,
    logout,
    exportBackup,
    importBackup,
    resetAllMarks,
    resetAllProgress
  } = useQnQ();

  // Pre-login Settings page (exact match to renderPreAuthSettings in js/auth.js)
  if (bootStatus !== 'authenticated') {
    return (
      <>
        <h1 className="sechead" style={{ marginTop: 0 }}>
          {trAuth('settingsTitle', lang)}
        </h1>
        <div className="setrow">
          <h3>{trAuth('appearance', lang)}</h3>
          <div className="seg">
            {(
              [
                ['auto', trAuth('themeAuto', lang)],
                ['light', trAuth('themeLight', lang)],
                ['dark', trAuth('themeDark', lang)]
              ] as const
            ).map(([v, lbl]) => (
              <label key={v}>
                <input
                  type="radio"
                  name="pre-theme"
                  value={v}
                  checked={prefs.theme === v}
                  onChange={() => updatePrefs({ theme: v })}
                />{' '}
                {lbl}
              </label>
            ))}
          </div>
        </div>
        <div className="setrow">
          <h3>{trAuth('pageDirHeading', lang)}</h3>
          <div className="seg">
            {(
              [
                ['rtl', trAuth('dirRtl', lang)],
                ['ltr', trAuth('dirLtr', lang)]
              ] as const
            ).map(([v, lbl]) => (
              <label key={v}>
                <input
                  type="radio"
                  name="pre-pdir"
                  value={v}
                  checked={pageDir === v}
                  onChange={() => setPageDir(v)}
                />{' '}
                {lbl}
              </label>
            ))}
          </div>
        </div>
        <div className="setrow">
          <h3>{trAuth('qDirHeading', lang)}</h3>
          <div className="seg">
            {(
              [
                ['rtl', trAuth('dirRtl', lang)],
                ['ltr', trAuth('dirLtr', lang)]
              ] as const
            ).map(([v, lbl]) => (
              <label key={v}>
                <input
                  type="radio"
                  name="pre-qdir"
                  value={v}
                  checked={qDir === v}
                  onChange={() => setQDir(v)}
                />{' '}
                {lbl}
              </label>
            ))}
          </div>
        </div>
        <div className="setrow">
          <h3>
            {trAuth('textSize', lang)}:{' '}
            <span id="pre-fsv">{faNum(prefs.fs, lang)}%</span>
          </h3>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              border: '2px solid var(--bd)',
              background: 'var(--paper)',
              boxShadow: '2px 2px 0 var(--sh)'
            }}
          >
            <button
              type="button"
              aria-label="Decrease text size by 5%"
              disabled={prefs.fs <= 85}
              onClick={() => updatePrefs({ fs: Math.max(85, (prefs.fs || 100) - 5) })}
              style={{
                width: '2.2rem',
                height: '2.1rem',
                border: 0,
                borderInlineEnd: '1.5px solid var(--bd)',
                background: prefs.fs <= 85 ? 'var(--ink-s)' : 'var(--card)',
                color: prefs.fs <= 85 ? 'var(--muted)' : 'var(--tx)',
                fontWeight: 900,
                fontSize: '1.1rem',
                cursor: prefs.fs <= 85 ? 'default' : 'pointer',
                opacity: prefs.fs <= 85 ? 0.45 : 1
              }}
            >
              −
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({ fs: 100 })}
              style={{
                minWidth: '3.8rem',
                height: '2.1rem',
                padding: '0 .55rem',
                border: 0,
                background: 'var(--paper)',
                color: 'var(--tx)',
                fontFamily: 'var(--mono)',
                fontWeight: 800,
                fontSize: '.86rem',
                cursor: 'pointer'
              }}
            >
              {faNum(prefs.fs, lang)}
              {lang === 'fa' ? '٪' : '%'}
            </button>
            <button
              type="button"
              aria-label="Increase text size by 5%"
              disabled={prefs.fs >= 140}
              onClick={() => updatePrefs({ fs: Math.min(140, (prefs.fs || 100) + 5) })}
              style={{
                width: '2.2rem',
                height: '2.1rem',
                border: 0,
                borderInlineStart: '1.5px solid var(--bd)',
                background: prefs.fs >= 140 ? 'var(--ink-s)' : 'var(--card)',
                color: prefs.fs >= 140 ? 'var(--muted)' : 'var(--tx)',
                fontWeight: 900,
                fontSize: '1.1rem',
                cursor: prefs.fs >= 140 ? 'default' : 'pointer',
                opacity: prefs.fs >= 140 ? 0.45 : 1
              }}
            >
              +
            </button>
          </div>
        </div>
        <div className="setrow">
          <h3>{trAuth('lessons', lang)}</h3>
          <div className="seg">
            <label>
              <input
                type="checkbox"
                id="pre-openless"
                checked={prefs.open}
                onChange={e => updatePrefs({ open: e.target.checked })}
              />{' '}
              {trAuth('openLessonsAuto', lang)}
            </label>
          </div>
        </div>
        <div style={{ marginTop: '1.2rem' }}>
          <Link className="btn" href="/">
            {trAuth('backToLogin', lang)}
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="sechead" style={{ marginTop: 0 }}>
        {trApp('settingsHeading', lang)}
      </h1>

      <div className="setrow">
        <h3>{trApp('courseAccount', lang)}</h3>
        <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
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
              if (safeConfirm(trApp('confirmLogout', lang))) logout();
            }}
          >
            {trApp('logoutBtn', lang)}
          </button>
        </div>
      </div>

      <div className="setrow">
        <h3>{trApp('appearance', lang)}</h3>
        <div className="seg">
          {(
            [
              ['auto', trApp('themeAuto', lang)],
              ['light', trApp('themeLight', lang)],
              ['dark', trApp('themeDark', lang)]
            ] as const
          ).map(([v, lbl]) => (
            <label key={v}>
              <input
                type="radio"
                name="theme"
                value={v}
                checked={prefs.theme === v}
                onChange={() => updatePrefs({ theme: v })}
              />{' '}
              {lbl}
            </label>
          ))}
        </div>
      </div>

      <div className="setrow">
        <h3>{trApp('pageDirHeading', lang)}</h3>
        <div className="seg">
          {(
            [
              ['rtl', trApp('dirRtl', lang)],
              ['ltr', trApp('dirLtr', lang)]
            ] as const
          ).map(([v, lbl]) => (
            <label key={v}>
              <input
                type="radio"
                name="pdir"
                value={v}
                checked={pageDir === v}
                onChange={() => setPageDir(v)}
              />{' '}
              {lbl}
            </label>
          ))}
        </div>
      </div>

      <div className="setrow">
        <h3>{trApp('qDirHeading', lang)}</h3>
        <div className="seg">
          {(
            [
              ['rtl', trApp('dirRtl', lang)],
              ['ltr', trApp('dirLtr', lang)]
            ] as const
          ).map(([v, lbl]) => (
            <label key={v}>
              <input
                type="radio"
                name="qdir"
                value={v}
                checked={qDir === v}
                onChange={() => setQDir(v)}
              />{' '}
              {lbl}
            </label>
          ))}
        </div>
      </div>

      <div className="setrow">
        <h3>
          {trApp('textSize', lang)}: <span id="fsv">{faNum(prefs.fs, lang)}%</span>
        </h3>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            border: '2px solid var(--bd)',
            background: 'var(--paper)',
            boxShadow: '2px 2px 0 var(--sh)'
          }}
        >
          <button
            type="button"
            aria-label="Decrease text size by 5%"
            disabled={prefs.fs <= 85}
            onClick={() => updatePrefs({ fs: Math.max(85, (prefs.fs || 100) - 5) })}
            style={{
              width: '2.2rem',
              height: '2.1rem',
              border: 0,
              borderInlineEnd: '1.5px solid var(--bd)',
              background: prefs.fs <= 85 ? 'var(--ink-s)' : 'var(--card)',
              color: prefs.fs <= 85 ? 'var(--muted)' : 'var(--tx)',
              fontWeight: 900,
              fontSize: '1.1rem',
              cursor: prefs.fs <= 85 ? 'default' : 'pointer',
              opacity: prefs.fs <= 85 ? 0.45 : 1
            }}
          >
            −
          </button>
          <button
            type="button"
            onClick={() => updatePrefs({ fs: 100 })}
            style={{
              minWidth: '3.8rem',
              height: '2.1rem',
              padding: '0 .55rem',
              border: 0,
              background: 'var(--paper)',
              color: 'var(--tx)',
              fontFamily: 'var(--mono)',
              fontWeight: 800,
              fontSize: '.86rem',
              cursor: 'pointer'
            }}
          >
            {faNum(prefs.fs, lang)}
            {lang === 'fa' ? '٪' : '%'}
          </button>
          <button
            type="button"
            aria-label="Increase text size by 5%"
            disabled={prefs.fs >= 140}
            onClick={() => updatePrefs({ fs: Math.min(140, (prefs.fs || 100) + 5) })}
            style={{
              width: '2.2rem',
              height: '2.1rem',
              border: 0,
              borderInlineStart: '1.5px solid var(--bd)',
              background: prefs.fs >= 140 ? 'var(--ink-s)' : 'var(--card)',
              color: prefs.fs >= 140 ? 'var(--muted)' : 'var(--tx)',
              fontWeight: 900,
              fontSize: '1.1rem',
              cursor: prefs.fs >= 140 ? 'default' : 'pointer',
              opacity: prefs.fs >= 140 ? 0.45 : 1
            }}
          >
            +
          </button>
        </div>
      </div>

      <div className="setrow">
        <h3>{trApp('lessonsHeading', lang)}</h3>
        <div className="seg">
          <label>
            <input
              type="checkbox"
              id="openless"
              checked={prefs.open}
              onChange={e => updatePrefs({ open: e.target.checked })}
            />{' '}
            {trApp('openLessonsAuto', lang)}
          </label>
        </div>
      </div>

      <div className="setrow">
        <h3>{trApp('backupHeading', lang)}</h3>
        <p className="stnote">{trApp('backupNote', lang)}</p>
        <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn teal" onClick={exportBackup}>
            {trApp('downloadBackup', lang)}
          </button>
          <label className="btn alt" style={{ cursor: 'pointer' }}>
            {trApp('importFile', lang)}
            <input
              type="file"
              id="imp"
              accept="application/json,.json"
              className="sr"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) importBackup(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      <div className="setrow">
        <h3>{trApp('resetHeading', lang)}</h3>
        <p className="stnote">{trApp('resetProgNote', lang)}</p>
        <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn alt" onClick={resetAllProgress}>
            <Icon name="redo" /> {trApp('resetProgBtn', lang)}
          </button>
          <button type="button" className="btn alt" onClick={resetAllMarks}>
            {trApp('resetMarksBtn', lang)}
          </button>
        </div>
      </div>

      <FooterNote />
    </>
  );
}
