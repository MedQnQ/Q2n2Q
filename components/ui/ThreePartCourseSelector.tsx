'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { parseCourseSlug } from '@/lib/qnq-utils';
import { trAuth } from '@/lib/i18n';
import { LangCode, ParsedCourseSlug } from '@/lib/types';

export function ThreePartCourseSelector({
  courses,
  preferredSlug,
  onSlugChange,
  lang = 'en',
  prefix = 'qb'
}: {
  courses: (string | { slug: string; title?: string })[];
  preferredSlug?: string;
  onSlugChange: (slug: string, meta: { subj: string; uni: string; courseLang: LangCode }) => void;
  lang?: LangCode;
  prefix?: string;
}) {
  const parsedList: ParsedCourseSlug[] = useMemo(
    () => (courses || []).map(c => parseCourseSlug(c)).filter(p => p.slug),
    [courses]
  );

  const uniqueSubjects = useMemo(() => {
    const arr: { key: string; label: string }[] = [];
    const seen = new Set<string>();
    parsedList.forEach(item => {
      if (!seen.has(item.courseKey)) {
        seen.add(item.courseKey);
        arr.push({ key: item.courseKey, label: item.courseLabel });
      }
    });
    return arr;
  }, [parsedList]);

  const [selectedSubj, setSelectedSubj] = useState<string>('');
  const [selectedUni, setSelectedUni] = useState<string>('');
  const [selectedSlug, setSelectedSlug] = useState<string>('');

  const rowRef = useRef<HTMLDivElement>(null);
  const colSubjRef = useRef<HTMLDivElement>(null);
  const colUniRef = useRef<HTMLDivElement>(null);
  const colLangRef = useRef<HTMLDivElement>(null);

  // Initialize from preferredSlug or saved localStorage
  useEffect(() => {
    if (!parsedList.length) {
      setSelectedSubj('');
      setSelectedUni('');
      setSelectedSlug('');
      onSlugChange('', { subj: '', uni: '', courseLang: 'en' });
      return;
    }

    const prefParsed = preferredSlug ? parseCourseSlug(preferredSlug) : null;
    const savedSubj = (prefParsed && prefParsed.courseKey) || (typeof window !== 'undefined' ? localStorage.getItem('qb_saved_subj') : '') || '';
    const savedUni = (prefParsed && prefParsed.uniCode) || (typeof window !== 'undefined' ? localStorage.getItem('qb_saved_uni') : '') || '';
    const savedLang = (prefParsed && prefParsed.langCode) || (typeof window !== 'undefined' ? localStorage.getItem('qb_saved_lang') : '') || '';

    const initSubj = uniqueSubjects.some(s => s.key === savedSubj)
      ? savedSubj
      : uniqueSubjects[0].key;

    const matchingUnis = parsedList.filter(i => i.courseKey === initSubj);
    const initUni = matchingUnis.some(i => i.uniCode === savedUni)
      ? savedUni
      : (matchingUnis[0]?.uniCode || '');

    const matchingLangs = parsedList.filter(i => i.courseKey === initSubj && i.uniCode === initUni);
    let initSlug = matchingLangs[0]?.slug || '';
    if (preferredSlug && matchingLangs.some(i => i.slug === preferredSlug)) {
      initSlug = preferredSlug;
    } else if (savedLang) {
      const found = matchingLangs.find(i => i.langCode === savedLang);
      if (found) initSlug = found.slug;
    }

    const chosenObj = matchingLangs.find(i => i.slug === initSlug) || matchingLangs[0];
    const cLang: LangCode = chosenObj && chosenObj.langCode === 'fa' ? 'fa' : 'en';

    setSelectedSubj(initSubj);
    setSelectedUni(initUni);
    setSelectedSlug(initSlug);
    onSlugChange(initSlug, { subj: initSubj, uni: initUni, courseLang: cLang });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsedList, preferredSlug]);

  const availableUnis = useMemo(() => {
    const matching = parsedList.filter(i => i.courseKey === selectedSubj);
    const seen = new Set<string>();
    const unis: string[] = [];
    matching.forEach(i => {
      if (!seen.has(i.uniCode)) {
        seen.add(i.uniCode);
        unis.push(i.uniCode);
      }
    });
    return unis;
  }, [parsedList, selectedSubj]);

  const availableLangs = useMemo(() => {
    return parsedList.filter(i => i.courseKey === selectedSubj && i.uniCode === selectedUni);
  }, [parsedList, selectedSubj, selectedUni]);

  const handleSubjChange = (newSubj: string) => {
    const matchingUnis = parsedList.filter(i => i.courseKey === newSubj);
    const nextUni = matchingUnis[0]?.uniCode || '';
    const matchingLangs = parsedList.filter(i => i.courseKey === newSubj && i.uniCode === nextUni);
    const nextItem = matchingLangs[0];
    const nextSlug = nextItem?.slug || '';
    const cLang: LangCode = nextItem?.langCode === 'fa' ? 'fa' : 'en';

    setSelectedSubj(newSubj);
    setSelectedUni(nextUni);
    setSelectedSlug(nextSlug);
    onSlugChange(nextSlug, { subj: newSubj, uni: nextUni, courseLang: cLang });
  };

  const handleUniChange = (newUni: string) => {
    const matchingLangs = parsedList.filter(i => i.courseKey === selectedSubj && i.uniCode === newUni);
    const nextItem = matchingLangs[0];
    const nextSlug = nextItem?.slug || '';
    const cLang: LangCode = nextItem?.langCode === 'fa' ? 'fa' : 'en';

    setSelectedUni(newUni);
    setSelectedSlug(nextSlug);
    onSlugChange(nextSlug, { subj: selectedSubj, uni: newUni, courseLang: cLang });
  };

  const handleSlugChange = (newSlug: string) => {
    const item = availableLangs.find(i => i.slug === newSlug);
    const cLang: LangCode = item?.langCode === 'fa' ? 'fa' : 'en';
    setSelectedSlug(newSlug);
    onSlugChange(newSlug, { subj: selectedSubj, uni: selectedUni, courseLang: cLang });
  };

  return (
    <div
      ref={rowRef}
      id={`${prefix}-3part-row`}
      style={{ display: 'flex', gap: '.45rem', alignItems: 'flex-end', marginBottom: '1.1rem', width: '100%' }}
    >
      <div ref={colSubjRef} id={`${prefix}-col-subj`} style={{ flex: '2 1 0%', minWidth: 0 }}>
        <label
          htmlFor={`${prefix}-subject`}
          style={{ display: 'block', fontWeight: 700, fontSize: '.8rem', marginBottom: '.25rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          {trAuth('lessonLabel', lang)}
        </label>
        <select
          id={`${prefix}-subject`}
          required
          value={selectedSubj}
          onChange={e => handleSubjChange(e.target.value)}
          style={{ width: '100%', height: '2.6rem', border: '2px solid var(--bd)', background: 'var(--paper)', color: 'var(--tx)', padding: '0 .5rem', font: 'inherit', fontSize: '.9rem', fontWeight: 700, textOverflow: 'ellipsis' }}
        >
          {!uniqueSubjects.length ? (
            <option value="">{trAuth('emptyOpt', lang)}</option>
          ) : (
            uniqueSubjects.map(s => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))
          )}
        </select>
      </div>

      <div ref={colUniRef} id={`${prefix}-col-uni`} style={{ flex: '1 1 0%', minWidth: 0 }}>
        <label
          htmlFor={`${prefix}-uni`}
          style={{ display: 'block', fontWeight: 700, fontSize: '.8rem', marginBottom: '.25rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          {trAuth('uniLabel', lang)}
        </label>
        <select
          id={`${prefix}-uni`}
          required
          value={selectedUni}
          onChange={e => handleUniChange(e.target.value)}
          style={{ width: '100%', height: '2.6rem', border: '2px solid var(--bd)', background: 'var(--paper)', color: 'var(--tx)', padding: '0 .4rem', font: 'inherit', fontSize: '.85rem', fontWeight: 700, textOverflow: 'ellipsis' }}
        >
          {!availableUnis.length ? (
            <option value="">—</option>
          ) : (
            availableUnis.map(u => (
              <option key={u} value={u}>{u}</option>
            ))
          )}
        </select>
      </div>

      <div ref={colLangRef} id={`${prefix}-col-lang`} style={{ flex: '1 1 0%', minWidth: 0 }}>
        <label
          htmlFor={`${prefix}-lang`}
          style={{ display: 'block', fontWeight: 700, fontSize: '.8rem', marginBottom: '.25rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          {trAuth('langLabel', lang)}
        </label>
        <select
          id={`${prefix}-lang`}
          required
          value={selectedSlug}
          onChange={e => handleSlugChange(e.target.value)}
          style={{ width: '100%', height: '2.6rem', border: '2px solid var(--bd)', background: 'var(--paper)', color: 'var(--tx)', padding: '0 .4rem', font: 'inherit', fontSize: '.85rem', fontWeight: 700, textOverflow: 'ellipsis' }}
        >
          {!availableLangs.length ? (
            <option value="">—</option>
          ) : (
            availableLangs.map(i => (
              <option key={i.slug} value={i.slug} data-lang={i.langCode}>
                {i.langLabel}
              </option>
            ))
          )}
        </select>
      </div>
    </div>
  );
}
