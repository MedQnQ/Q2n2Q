'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQnQ } from '@/lib/qnq-context';
import { faNum, trApp } from '@/lib/i18n';
import { fmtPace, stripHtml } from '@/lib/qnq-utils';
import { Icon } from '@/components/ui/Icons';
import { QuestionItem } from '@/lib/types';

function buildWatermarkMask(text: string): string {
  const safe = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const w = Math.max(150, Math.round(text.length * 5.6 + 20));
  const h = Math.max(46, Math.round(w * 0.2));
  const cx = w / 2;
  const cy = h / 2;
  let texts = '';
  for (const dy of [-2 * h, -h, 0, h, 2 * h]) {
    for (const dx of [-w, 0, w]) {
      const tx = Math.round(cx + dx);
      const ty = Math.round(cy + dy);
      texts += `<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="middle" transform="rotate(-24 ${tx} ${ty})" font-family="monospace" font-size="10.5" font-weight="700" fill="#000">${safe}</text>`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${texts}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

interface QuestionCardProps {
  q: QuestionItem;
  mode?: 'list' | 'run' | 'review';
  qnum?: number;
  choice?: number | null;
  showSess?: boolean;
  paceMs?: number | null;
  inSaved?: boolean;
}

export function QuestionCard({
  q,
  mode = 'list',
  qnum,
  choice: propChoice = null,
  showSess = false,
  paceMs = null,
  inSaved = false
}: QuestionCardProps) {
  const {
    lang,
    prefs,
    st,
    peekSet,
    activeQId,
    setActiveQId,
    sessById,
    byId,
    exSlugOf,
    isGuestMode,
    savedCfg,
    watermarkText,
    pickOption,
    toggleStrike,
    toggleMark,
    togglePeek,
    resetQuestion,
    updateNote
  } = useQnQ();

  const a = st.a[q.id];
  const m = st.m[q.id];
  const [noteVal, setNoteVal] = useState<string>(m?.n || '');
  const wmMask = useMemo(
    () => (watermarkText ? buildWatermarkMask(watermarkText) : ''),
    [watermarkText]
  );

  useEffect(() => {
    setNoteVal(m?.n || '');
  }, [m?.n]);

  const showQ = !inSaved || savedCfg.incQ;
  const showNote = (!inSaved || savedCfg.incNote) && !isGuestMode;
  const forceAns = inSaved && (savedCfg.incAns || savedCfg.incLesson);
  const forceLesson = inSaved && savedCfg.incLesson;

  let choice: number | null = null;
  let revealed = false;

  if (mode === 'list') {
    if (a) {
      choice = a.c;
      revealed = true;
    } else if (peekSet.has(q.id) || forceAns) {
      revealed = true;
    }
  } else if (mode === 'run') {
    const c = st.draft?.ans[q.id];
    choice = c === undefined ? null : c;
  } else if (mode === 'review') {
    choice = propChoice == null ? null : propChoice;
    revealed = true;
  }

  const sess = sessById[q.session] || {
    id: q.session,
    eyebrow: q.session,
    title: q.session,
    color: 'navy'
  };
  const marked = !isGuestMode && !!m;
  const struckArr = st.sk?.[q.id] || [];
  const dispNum = qnum != null ? qnum : q.num;
  const label = `${trApp('questionWord', lang)} ${faNum(dispNum, lang)}`;
  const short = (q.opts || []).every(tx => stripHtml(tx).length <= 26);
  const isKb = activeQId === q.id;

  const qLabelStr = (item: QuestionItem) => {
    const s = sessById[item.session];
    return `${s ? s.eyebrow : item.session} · ${trApp('qShortPrefix', lang)}${faNum(item.num, lang)}`;
  };

  const renderAnsBody = (targetQ: QuestionItem, forceOpenLesson: boolean) => {
    const lab = targetQ.labels || ['A', 'B', 'C', 'D'];
    const openLess = prefs.open || forceOpenLesson;
    return (
      <>
        <div className="ab">
          <p className="lbl">
            {trApp('detailedAnswer', lang)}{' '}
            <span className="pill">
              {trApp('option', lang)} {lab[targetQ.answer]}
            </span>
          </p>
          {targetQ.flag && (
            <p className="flag" dangerouslySetInnerHTML={{ __html: targetQ.flag }} />
          )}
          <div dangerouslySetInnerHTML={{ __html: targetQ.explain || '' }} />
        </div>
        {targetQ.lesson && (
          <details className="dd lesson" open={openLess ? true : undefined}>
            <summary>{trApp('lesson', lang)}</summary>
            <div dangerouslySetInnerHTML={{ __html: targetQ.lesson }} />
          </details>
        )}
        {targetQ.steps && (
          <details className="dd steps">
            <summary>{trApp('stepsSummary', lang)}</summary>
            <div dangerouslySetInnerHTML={{ __html: targetQ.steps }} />
          </details>
        )}
      </>
    );
  };

  return (
    <article
      className={`q g-${sess.color}${isKb ? ' kb-focus' : ''}`}
      id={`q-${q.id}`}
      data-id={q.id}
      data-mode={mode}
      data-qnum={dispNum}
      data-ss={showSess ? 1 : 0}
      data-choice={mode === 'review' ? (choice == null ? '' : choice) : undefined}
      data-pace={paceMs != null ? paceMs : undefined}
      onClick={() => setActiveQId(q.id)}
    >
      <div className="qcard">
        {wmMask && (
          <div
            className="qcard-wm"
            aria-hidden="true"
            style={{
              WebkitMaskImage: wmMask,
              maskImage: wmMask
            }}
          />
        )}
        <div className="qh">
          <h2 className="qn">{label}</h2>
          {showSess && !q.full && (
            <Link className="tagchip sess" href={`/s/${sess.id}`}>
              {sess.eyebrow}
            </Link>
          )}
          {paceMs != null && paceMs > 0 && (
            <span className="tagchip pace" title={trApp('avgPaceStat', lang)}>
              <Icon name="clock" /> {fmtPace(paceMs, lang)}
            </span>
          )}
          <span className="st">
            <button
              type="button"
              className="starbtn"
              aria-pressed={marked}
              aria-label={trApp('bookmarkAria', lang)}
              title={trApp('bookmarkTitle', lang)}
              onClick={e => {
                e.stopPropagation();
                toggleMark(q.id);
              }}
            >
              <Icon name="star" />
            </button>
          </span>
        </div>

        {showQ && (
          <>
            <div
              className="qt"
              dangerouslySetInnerHTML={{ __html: q.text || '' }}
            />
            <div
              className={`opts${short ? ' two' : ''}`}
              role="group"
              aria-label={trApp('optionsAria', lang)}
            >
              {(q.opts || []).map((tx, i) => {
                const isStruck = !revealed && struckArr.indexOf(i) >= 0;
                let c = 'opt';
                if (revealed) {
                  c += ' locked';
                  if (i === q.answer) c += ' key';
                  else if (i === choice) c += ' bad';
                  else c += ' dim';
                } else {
                  if (choice === i) c += ' sel';
                  if (isStruck) c += ' struck';
                }
                const labels = q.labels || ['A', 'B', 'C', 'D'];
                return (
                  <div
                    key={i}
                    className={c}
                    role="button"
                    tabIndex={0}
                    aria-disabled={revealed ? true : undefined}
                    onClick={e => {
                      e.stopPropagation();
                      if (!revealed) {
                        pickOption(q.id, i, mode);
                      }
                    }}
                    onContextMenu={e => {
                      if (!revealed && mode !== 'review') {
                        e.preventDefault();
                        toggleStrike(q.id, i, mode);
                      }
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (!revealed) pickOption(q.id, i, mode);
                      }
                    }}
                  >
                    <span className="L">{labels[i] || i + 1}</span>
                    <span className="t" dangerouslySetInnerHTML={{ __html: tx }} />
                    {!revealed && (
                      <button
                        type="button"
                        className="strike-btn"
                        title={trApp('strikeOptTitle', lang)}
                        aria-label={trApp('strikeOptTitle', lang)}
                        aria-pressed={isStruck}
                        onClick={e => {
                          e.stopPropagation();
                          toggleStrike(q.id, i, mode);
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {mode === 'list' && (
              <div className="qfoot">
                {!revealed ? (
                  <button
                    type="button"
                    className="btn sm alt"
                    onClick={e => {
                      e.stopPropagation();
                      togglePeek(q.id);
                    }}
                  >
                    {trApp('showAnswer', lang)}
                  </button>
                ) : a ? (
                  <>
                    <span className={`verdict ${a.ok ? 'ok' : 'no'}`}>
                      {a.ok ? trApp('correct', lang) : trApp('wrong', lang)}
                    </span>
                    <button
                      type="button"
                      className="btn sm alt"
                      onClick={e => {
                        e.stopPropagation();
                        resetQuestion(q.id);
                      }}
                    >
                      <Icon name="redo" /> {trApp('retry', lang)}
                    </button>
                  </>
                ) : (
                  !forceAns && (
                    <button
                      type="button"
                      className="btn sm alt"
                      onClick={e => {
                        e.stopPropagation();
                        togglePeek(q.id);
                      }}
                    >
                      <Icon name="redo" /> {trApp('hideAnswer', lang)}
                    </button>
                  )
                )}
              </div>
            )}
          </>
        )}

        {mode === 'review' && (
          <div className="qfoot">
            {choice == null ? (
              <span
                className="verdict"
                style={{ background: 'var(--mustard)', color: '#0F1720' }}
              >
                {trApp('unanswered', lang)}
              </span>
            ) : (
              <span className={`verdict ${choice === q.answer ? 'ok' : 'no'}`}>
                {choice === q.answer ? trApp('correct', lang) : trApp('wrong', lang)}
              </span>
            )}
          </div>
        )}

        {mode !== 'run' && (
          <>
            {q.exams && q.exams.length > 0 && (
              <div className="src">
                <span>{trApp('repeatedInExams', lang)}</span>
                {q.exams.map((e, idx) => {
                  const sl = exSlugOf(e.name);
                  const sep = lang === 'fa' ? '، ' : ', ';
                  const numsTxt =
                    e.nums && e.nums.length
                      ? ` · ${trApp('qShortPrefix', lang)}${e.nums.map(n => faNum(n, lang)).join(sep)}`
                      : '';
                  return sl ? (
                    <Link key={idx} className="ex" href={`/e/${sl}`}>
                      {e.name}
                      {numsTxt}
                    </Link>
                  ) : (
                    <span key={idx} className="ex">
                      {e.name}
                      {numsTxt}
                    </span>
                  );
                })}
              </div>
            )}
            {q.xrefs && q.xrefs.length > 0 && (
              <div className="related">
                <span>{trApp('relatedQuestions', lang)}</span>
                {q.xrefs.map(x =>
                  byId[x] ? (
                    <Link key={x} href={`/q/${x}`}>
                      {qLabelStr(byId[x])}
                    </Link>
                  ) : null
                )}
              </div>
            )}
          </>
        )}

        {marked && mode !== 'run' && showNote && (
          <div className="note">
            <textarea
              rows={2}
              placeholder={trApp('notePlaceholder', lang)}
              value={noteVal}
              onChange={e => {
                setNoteVal(e.target.value);
                updateNote(q.id, e.target.value);
              }}
            />
          </div>
        )}

        {revealed && (
          <div className="ansblk">
            {q.dupOf && byId[q.dupOf] ? (
              <>
                <div className="dupnote">
                  <p className="lbl">
                    {trApp('answer', lang)}{' '}
                    <span className="pill">
                      {trApp('option', lang)} {(q.labels || ['A', 'B', 'C', 'D'])[q.answer]}
                    </span>
                  </p>
                  {q.dupNote && (
                    <div dangerouslySetInnerHTML={{ __html: q.dupNote }} />
                  )}
                </div>
                <details className="dd steps" open>
                  <summary>{trApp('origQuestionSummary', lang)}</summary>
                  {renderAnsBody(byId[q.dupOf], forceLesson)}
                </details>
              </>
            ) : (
              renderAnsBody(q, forceLesson)
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function GuestLockedView({ featureName }: { featureName?: string }) {
  const { lang, setSwitchModalOpen, logout } = useQnQ();
  const title = featureName
    ? `${trApp('guestLockTitle', lang)} — ${featureName}`
    : trApp('guestLockTitle', lang);

  return (
    <div className="guest-lock-box">
      <div className="gl-ico">
        <Icon name="lock" />
      </div>
      <h2>{title}</h2>
      <p>{trApp('guestLockDesc', lang)}</p>
      <div style={{ display: 'flex', gap: '.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="btn teal" onClick={() => logout()}>
          {trApp('guestLockLoginBtn', lang)}
        </button>
        <button type="button" className="btn rust" onClick={() => setSwitchModalOpen(true)}>
          {trApp('switchCourse', lang)}
        </button>
        <Link className="btn alt" href="/">
          {trApp('backHome', lang)}
        </Link>
      </div>
    </div>
  );
}

export function FooterNote() {
  const { course, qdata, lang } = useQnQ();
  const courseTitle = course?.title || qdata?.title || 'Medical QnQ';
  return lang === 'fa' ? (
    <p className="foot">
      <b>Medical QnQ</b> (بانک سؤالات و آزمون‌ها) · {courseTitle} · پیشرفت شما به‌صورت خودکار
      ذخیره و همگام‌سازی می‌شود.
    </p>
  ) : (
    <p className="foot">
      <b>Medical QnQ</b> (Questions &amp; Quizzes) · {courseTitle} · Progress is automatically
      saved and synced.
    </p>
  );
}

export function KbHintBar() {
  const { lang } = useQnQ();
  return (
    <div
      className="kb-hint no-print"
      dangerouslySetInnerHTML={{ __html: trApp('kbHintHtml', lang) }}
    />
  );
}
