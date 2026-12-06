'use client';

import React, { useState } from 'react';
import { useQnQ } from '@/lib/qnq-context';
import { trAuth, translateServerError } from '@/lib/i18n';
import { ThreePartCourseSelector } from '@/components/ui/ThreePartCourseSelector';
import {
  LANG_COURSE_KEY,
  LANG_KEY,
  PDIR_KEY,
  QDIR_COURSE_KEY,
  QDIR_KEY,
  getDeviceId
} from '@/lib/qnq-utils';
import { LangCode } from '@/lib/types';

export function BroadcastBanner() {
  const { broadcastMsg, lang } = useQnQ();
  const clean = (broadcastMsg || '').trim();
  if (!clean) return null;

  const badge = trAuth('noticeBadge', lang);
  const badgeStyle: React.CSSProperties = {
    background: '#0F1720',
    color: '#FACC15',
    fontFamily: 'var(--mono,monospace)',
    fontSize: '0.68rem',
    padding: '0.1rem 0.4rem',
    fontWeight: 900,
    letterSpacing: '0.04em',
    flexShrink: 0,
    lineHeight: 1.1
  };

  return (
    <div
      id="qb-broadcast-bar"
      style={{
        background: '#FACC15',
        color: '#0F1720',
        borderBottom: '2px solid var(--bd, #0F1720)',
        boxShadow: '0 2px 0 var(--sh, rgba(15,23,32,0.12))',
        padding: '0.28rem 0.8rem',
        fontFamily: 'inherit',
        fontWeight: 800,
        fontSize: '0.88rem',
        lineHeight: 1.25,
        textAlign: 'center',
        position: 'relative',
        zIndex: 9998,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.55rem',
        direction: 'auto' as any
      }}
    >
      <span style={badgeStyle}>{badge}</span>
      <span style={{ minWidth: 0, overflowWrap: 'break-word' }}>{clean}</span>
      <span style={badgeStyle}>{badge}</span>
    </div>
  );
}

export function PreLoginBottomBanner() {
  const { bootStatus, loginBannerMsg, lang } = useQnQ();
  const clean = (loginBannerMsg || '').trim();
  if (bootStatus === 'authenticated' || !clean) return null;

  const badge = trAuth('noticeBadge', lang);
  const badgeStyle: React.CSSProperties = {
    background: '#0F1720',
    color: '#FCA5A5',
    fontFamily: 'var(--mono,monospace)',
    fontSize: '0.68rem',
    padding: '0.1rem 0.4rem',
    fontWeight: 900,
    letterSpacing: '0.04em',
    flexShrink: 0,
    lineHeight: 1.1
  };

  return (
    <div
      id="qb-login-bottom-bar"
      style={{
        background: '#EF4444',
        color: '#FFFFFF',
        borderTop: '2px solid var(--bd, #0F1720)',
        boxShadow: '0 -2px 0 var(--sh, rgba(15,23,32,0.12))',
        padding: '0.28rem 0.8rem',
        fontFamily: 'inherit',
        fontWeight: 800,
        fontSize: '0.88rem',
        lineHeight: 1.25,
        textAlign: 'center',
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 9998,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.55rem',
        direction: 'auto' as any
      }}
    >
      <span style={badgeStyle}>{badge}</span>
      <span style={{ minWidth: 0, overflowWrap: 'break-word' }}>{clean}</span>
      <span style={badgeStyle}>{badge}</span>
    </div>
  );
}

export function WatermarkOverlay() {
  return null;
}

export function SwitchCourseModal() {
  const {
    switchModalOpen,
    setSwitchModalOpen,
    availableCourses,
    course,
    isGuestMode,
    lang,
    syncProgressToServer,
    bootCourseSession
  } = useQnQ();

  const [targetSlug, setTargetSlug] = useState<string>('');
  const [targetMeta, setTargetMeta] = useState<{ subj: string; uni: string; courseLang: LangCode }>({
    subj: '',
    uni: '',
    courseLang: 'en'
  });
  const [errMsg, setErrMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  if (!switchModalOpen) return null;

  const curSlug = course?.slug || (typeof window !== 'undefined' ? localStorage.getItem('qb_active_course') : '') || '';
  const coursesList = (!isGuestMode && course?.allowedCourses && course.allowedCourses.length)
    ? course.allowedCourses
    : availableCourses;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetSlug) return;
    if (targetSlug === curSlug) {
      setSwitchModalOpen(false);
      return;
    }

    setErrMsg('');
    setSubmitting(true);

    const token = typeof window !== 'undefined' ? (localStorage.getItem('qb_auth_token') || '') : '';
    const username = typeof window !== 'undefined' ? (localStorage.getItem('qb_saved_user') || '') : '';

    try {
      if (!isGuestMode) {
        try {
          await syncProgressToServer(true);
        } catch (e) {}
      }
      const res = await fetch('/api/proxy?action=login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(
          isGuestMode
            ? { course: targetSlug, guest: true, deviceId: getDeviceId() }
            : { course: targetSlug, username, licenseCode: '__SESSION__', deviceId: getDeviceId() }
        )
      });
      const data = await res.json();
      if (!res.ok) {
        let msg = translateServerError(data.error, lang) || trAuth('courseNotAllowed', lang);
        if (res.status === 403 || /only valid for|invalid license|does not have an active license/i.test(data.error || '')) {
          msg = trAuth('courseNotAllowed', lang);
        }
        setErrMsg(msg);
        setSubmitting(false);
        return;
      }

      const courseLang = targetMeta.courseLang;
      const courseDir = courseLang === 'fa' ? 'rtl' : 'ltr';

      if (typeof window !== 'undefined') {
        localStorage.setItem('qb_saved_subj', targetMeta.subj);
        localStorage.setItem('qb_saved_uni', targetMeta.uni);
        localStorage.setItem('qb_saved_lang', courseLang);
        localStorage.setItem(LANG_KEY, courseLang);
        localStorage.setItem(LANG_COURSE_KEY, data.course);
        localStorage.setItem(PDIR_KEY, courseDir);
        localStorage.setItem(QDIR_KEY, courseDir);
        localStorage.setItem(QDIR_COURSE_KEY, data.course);
        localStorage.setItem('qb_auth_token', data.token);
        localStorage.setItem('qb_active_course', data.course);
        if (Array.isArray(data.allowedCourses)) {
          localStorage.setItem('qb_allowed_courses', JSON.stringify(data.allowedCourses));
        }
        if (isGuestMode || data.guest) localStorage.setItem('qb_is_guest', '1');
      }

      setSubmitting(false);
      setSwitchModalOpen(false);
      await bootCourseSession(data);
    } catch (err) {
      setErrMsg(trAuth('networkError', lang));
      setSubmitting(false);
    }
  };

  return (
    <div
      id="qb-switch-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9995,
        background: 'rgba(15,23,32,0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
      onClick={e => {
        if (e.target === e.currentTarget) setSwitchModalOpen(false);
      }}
    >
      <div style={{ width: '100%', maxWidth: '26.5rem', background: 'var(--card)', border: '2px solid var(--bd)', boxShadow: '6px 6px 0 var(--sh)', padding: '1.4rem 1.3rem' }}>
        <h2 style={{ fontSize: '1.3rem', marginBottom: '.35rem' }}>{trAuth('switchModalTitle', lang)}</h2>
        <p style={{ fontSize: '.85rem', color: 'var(--muted)', marginBottom: '1rem' }}>{trAuth('switchModalDesc', lang)}</p>
        {errMsg && (
          <div id="qb-sw-err" className="trap" style={{ margin: '0 0 .9rem', fontWeight: 700 }}>
            {errMsg}
          </div>
        )}
        <div id="qb-sw-body">
          <form id="qb-sw-form" autoComplete="off" onSubmit={handleSubmit}>
            <ThreePartCourseSelector
              courses={coursesList}
              preferredSlug={curSlug}
              lang={lang}
              prefix="qb-sw"
              onSlugChange={(slug, meta) => {
                setTargetSlug(slug);
                setTargetMeta(meta);
              }}
            />
            <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
              <button
                type="submit"
                id="qb-sw-submit"
                className="btn rust"
                style={{ flex: '1 1 auto' }}
                disabled={submitting}
              >
                {submitting ? trAuth('verifyingBtn', lang) : trAuth('switchCourseBtn', lang)}
              </button>
              <button
                type="button"
                id="qb-sw-cancel"
                className="btn alt"
                onClick={() => setSwitchModalOpen(false)}
              >
                {trAuth('cancelBtn', lang)}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export function ToastBanner() {
  const { toastMsg } = useQnQ();
  if (!toastMsg) return null;
  return <div className="toast">{toastMsg}</div>;
}
