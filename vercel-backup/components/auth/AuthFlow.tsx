'use client';

import React, { useEffect, useState } from 'react';
import { useQnQ } from '@/lib/qnq-context';
import { MAJOR_OPTIONS, normalizeMajorValue, trAuth, translateServerError } from '@/lib/i18n';
import {
  LANG_COURSE_KEY,
  LANG_KEY,
  PDIR_KEY,
  QDIR_COURSE_KEY,
  QDIR_KEY,
  getDeviceId,
  normalizeDigitsOnly,
  normalizePasswordInput,
  parseCourseSlug,
  validatePasswordClient
} from '@/lib/qnq-utils';
import { PasswordChecklist, PasswordField } from '@/components/ui/PasswordField';
import { ThreePartCourseSelector } from '@/components/ui/ThreePartCourseSelector';
import { LangCode } from '@/lib/types';

export function AuthFlow() {
  const {
    authMode,
    setAuthMode,
    pendingSession,
    setPendingSession,
    availableCourses,
    loginError,
    setLoginError,
    lang,
    bootCourseSession,
    isPreviewDemo,
    demoAdminPath,
    loginPreviewDemoOneClick
  } = useQnQ();

  // Form states
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [major, setMajor] = useState('');
  const [term, setTerm] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [licenseCode, setLicenseCode] = useState('');
  const [regPass1, setRegPass1] = useState('');
  const [regPass2, setRegPass2] = useState('');
  const [redeemCode, setRedeemCode] = useState('');

  const [selectedSlug, setSelectedSlug] = useState('');
  const [selectedMeta, setSelectedMeta] = useState<{ subj: string; uni: string; courseLang: LangCode }>({
    subj: '',
    uni: '',
    courseLang: 'en'
  });

  const [submitting, setSubmitting] = useState(false);
  const [redeemSubmitting, setRedeemSubmitting] = useState(false);
  const [canOfferLoginSelfReset, setCanOfferLoginSelfReset] = useState(false);

  // Keep auth inputs cleanly empty on entry (no pre-filled or demo usernames)

  const inputStyleLtr: React.CSSProperties = {
    width: '100%',
    height: '2.6rem',
    border: '2px solid var(--bd)',
    background: 'var(--paper)',
    color: 'var(--tx)',
    padding: '0 .8rem',
    font: 'inherit',
    marginBottom: '.85rem',
    direction: 'ltr',
    textAlign: 'left'
  };

  const inputStyleAuto: React.CSSProperties = {
    width: '100%',
    height: '2.6rem',
    border: '2px solid var(--bd)',
    background: 'var(--paper)',
    color: 'var(--tx)',
    padding: '0 .8rem',
    font: 'inherit',
    marginBottom: '.85rem',
    direction: 'auto' as any
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontWeight: 700,
    fontSize: '.83rem',
    marginBottom: '.22rem',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  };

  const displayError = loginError ? translateServerError(loginError, lang) : '';

  // Submit Login (Step 1)
  const submitLoginRequest = async (useSelfReset = false, overrideUser?: string, overridePass?: string) => {
    const cleanUser = (overrideUser ?? username).trim();
    const cleanPass = normalizePasswordInput(overridePass ?? password);

    if (!cleanUser || !cleanPass) {
      setLoginError(trAuth('fillRequiredErr', lang));
      return;
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem('qb_saved_user', cleanUser);
    }
    setCanOfferLoginSelfReset(false);
    setLoginError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/proxy?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanUser,
          password: cleanPass,
          selfResetDevice: !!useSelfReset,
          deviceId: getDeviceId()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setCanOfferLoginSelfReset(!!(data && data.deviceLocked && data.canSelfReset));
        setLoginError(data.error || trAuth('loginFailed', lang));
        setSubmitting(false);
        return;
      }

      if (data.step === 'select_course' || Array.isArray(data.allowedCourses)) {
        setPendingSession({
          isGuest: false,
          preAuthToken: data.preAuthToken || data.token || '',
          username: data.username || cleanUser,
          fullName: data.fullName || '',
          allowedCourses: data.allowedCourses || availableCourses || []
        });
        setAuthMode('select_course');
        setLoginError('');
        setSubmitting(false);
        return;
      }

      if (typeof window !== 'undefined') {
        localStorage.removeItem('qb_is_guest');
        localStorage.setItem('qb_auth_token', data.token);
        localStorage.setItem('qb_active_course', data.course);
      }
      setSubmitting(false);
      await bootCourseSession(data);
    } catch (err) {
      setLoginError(trAuth('networkError', lang));
      setSubmitting(false);
    }
  };

  // Submit Registration
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    const cleanName = fullName.trim();
    const cleanMajor = normalizeMajorValue(major);
    const cleanTerm = normalizeDigitsOnly(term);
    const cleanRef = referralCode.trim();
    const cleanCode = licenseCode.replace(/\s+/g, '').toUpperCase();
    const pass1 = normalizePasswordInput(regPass1);
    const pass2 = normalizePasswordInput(regPass2);

    if (!cleanUser || !cleanName || !cleanMajor || !cleanTerm || !cleanCode || !pass1) {
      setLoginError(trAuth('fillRequiredErr', lang));
      return;
    }
    if (!/^\d+$/.test(cleanTerm)) {
      setLoginError(trAuth('termNumberErr', lang));
      return;
    }
    const pwErr = validatePasswordClient(pass1, lang);
    if (pwErr) {
      setLoginError(pwErr);
      return;
    }
    if (pass1 !== pass2) {
      setLoginError(trAuth('passMismatchErr', lang));
      return;
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem('qb_saved_user', cleanUser);
      localStorage.setItem('qb_uni_id', cleanUser);
      localStorage.setItem('qb_saved_fullname', cleanName);
      localStorage.setItem('qb_saved_major', cleanMajor);
      localStorage.setItem('qb_saved_term', cleanTerm);
    }

    setSubmitting(true);
    setLoginError('');

    try {
      const res = await fetch('/api/proxy?action=register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'register',
          username: cleanUser,
          fullName: cleanName,
          major: cleanMajor,
          term: cleanTerm,
          referralCode: cleanRef,
          licenseCode: cleanCode,
          password: pass1,
          deviceId: getDeviceId()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || trAuth('registerFailed', lang));
        setSubmitting(false);
        return;
      }

      if (typeof window !== 'undefined') {
        localStorage.setItem('qb_saved_code', cleanCode);
      }
      setPendingSession({
        isGuest: false,
        preAuthToken: data.preAuthToken || data.token || '',
        username: data.username || cleanUser,
        fullName: data.fullName || cleanName,
        allowedCourses: data.allowedCourses || availableCourses || [],
        defaultCourse: data.defaultCourse || null
      });
      setAuthMode('select_course');
      setLoginError('');
      setSubmitting(false);
    } catch (err) {
      setLoginError(trAuth('networkError', lang));
      setSubmitting(false);
    }
  };

  // Submit Course Selection (Step 2)
  const handleSelectCourseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSession) return;
    if (!selectedSlug) {
      setLoginError(trAuth('selectValidCourse', lang));
      return;
    }

    setSubmitting(true);
    setLoginError('');
    const isGuest = !!pendingSession.isGuest;

    try {
      const res = await fetch('/api/proxy?action=login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(pendingSession.preAuthToken ? { Authorization: `Bearer ${pendingSession.preAuthToken}` } : {})
        },
        body: JSON.stringify(
          isGuest
            ? { course: selectedSlug, guest: true, deviceId: getDeviceId() }
            : { course: selectedSlug, username: pendingSession.username, licenseCode: '__SESSION__', deviceId: getDeviceId() }
        )
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || trAuth('loginFailed', lang));
        setSubmitting(false);
        return;
      }

      const courseLang = selectedMeta.courseLang;
      const courseDir = courseLang === 'fa' ? 'rtl' : 'ltr';

      if (typeof window !== 'undefined') {
        localStorage.setItem('qb_saved_subj', selectedMeta.subj);
        localStorage.setItem('qb_saved_uni', selectedMeta.uni);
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
        } else if (Array.isArray(pendingSession.allowedCourses)) {
          localStorage.setItem('qb_allowed_courses', JSON.stringify(pendingSession.allowedCourses));
        }
        if (isGuest || data.guest) localStorage.setItem('qb_is_guest', '1');
        else localStorage.removeItem('qb_is_guest');
      }

      setPendingSession(null);
      setSubmitting(false);
      await bootCourseSession(data);
    } catch (err) {
      setLoginError(trAuth('networkError', lang));
      setSubmitting(false);
    }
  };

  // Redeem additional license on Select Course screen
  const handleRedeemOnSelect = async () => {
    if (!pendingSession) return;
    const code = redeemCode.replace(/\s+/g, '').toUpperCase();
    if (!code) return;
    setRedeemSubmitting(true);
    setLoginError('');

    try {
      const res = await fetch('/api/proxy?action=redeem_license', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(pendingSession.preAuthToken ? { Authorization: `Bearer ${pendingSession.preAuthToken}` } : {})
        },
        body: JSON.stringify({ licenseCode: code, deviceId: getDeviceId() })
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || trAuth('registerFailed', lang));
        setRedeemSubmitting(false);
        return;
      }
      setRedeemCode('');
      setPendingSession(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          allowedCourses: Array.isArray(data.allowedCourses) ? data.allowedCourses : prev.allowedCourses,
          defaultCourse: data.addedCourse && data.addedCourse !== 'all' ? data.addedCourse : prev.defaultCourse
        };
      });
      setRedeemSubmitting(false);
    } catch (e) {
      setLoginError(trAuth('networkError', lang));
      setRedeemSubmitting(false);
    }
  };

  // ================= 1. COURSE SELECTION SCREEN =================
  if (authMode === 'select_course' && pendingSession) {
    const isGuest = !!pendingSession.isGuest;
    const availCourses = (pendingSession.allowedCourses && pendingSession.allowedCourses.length)
      ? pendingSession.allowedCourses
      : (isGuest ? availableCourses : []);
    const parsedList = availCourses.map(c => parseCourseSlug(c)).filter(p => p.slug);
    const firstSlug = parsedList[0]?.slug || '';
    const prefCourse = pendingSession.defaultCourse
      || (typeof window !== 'undefined' ? localStorage.getItem('qb_active_course') : '')
      || firstSlug
      || '';

    const userBadge = isGuest
      ? 'MEDICAL QnQ · GUEST MODE (10 FREE QS)'
      : `MEDICAL QnQ · ID: ${(pendingSession.username || '').toUpperCase()}`;

    return (
      <div style={{ maxWidth: '28rem', margin: '1.8rem auto 3.5rem', background: 'var(--card)', border: '2px solid var(--bd)', boxShadow: '6px 6px 0 var(--sh)', padding: '1.6rem 1.4rem' }}>
        <span className="eyebrow" style={{ background: '#FFFFFF', color: '#0F1720', border: '2px solid #0F1720', padding: '.2rem .55rem', display: 'inline-block', fontWeight: 800, marginBottom: '.6rem', direction: 'ltr' }}>
          {userBadge}
        </span>
        <h1 style={{ fontSize: '1.48rem', marginBottom: '.35rem' }}>{trAuth('selectCourseTitle', lang)}</h1>
        <p style={{ fontSize: '.85rem', color: 'var(--muted)', marginBottom: '1.1rem' }}>
          {isGuest ? trAuth('selectCourseDescGuest', lang) : trAuth('selectCourseDescUser', lang)}
        </p>
        {displayError && (
          <div className="trap" style={{ margin: '0 0 1rem', fontWeight: 700 }}>
            {displayError}
          </div>
        )}
        <form id="qb-select-course-form" method="post" action="#" autoComplete="off" onSubmit={handleSelectCourseSubmit}>
          <ThreePartCourseSelector
            courses={availCourses}
            preferredSlug={prefCourse}
            lang={lang}
            prefix="qb"
            onSlugChange={(slug, meta) => {
              setSelectedSlug(slug);
              setSelectedMeta(meta);
            }}
          />
          {!parsedList.length && (
            <div className="empty" style={{ margin: '.8rem 0' }}>{trAuth('courseNotAllowed', lang)}</div>
          )}
          <button
            type="submit"
            id="qb-enter-course-btn"
            className="btn teal"
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={!parsedList.length || submitting}
          >
            {submitting ? trAuth('verifyingBtn', lang) : trAuth('enterCourseBtn', lang)}
          </button>
          <button
            type="button"
            id="qb-back-login-btn"
            className="btn alt"
            style={{ width: '100%', justifyContent: 'center', marginTop: '.55rem' }}
            onClick={() => {
              setPendingSession(null);
              setAuthMode('login');
              setLoginError('');
            }}
          >
            {trAuth('backToLogin', lang)}
          </button>
        </form>

        {!isGuest && (
          <details style={{ marginTop: '1rem', borderTop: '2px dashed var(--line)', paddingTop: '.8rem' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: '.84rem', color: 'var(--teal)' }}>
              {trAuth('addLicenseToggleBtn', lang)}
            </summary>
            <div style={{ display: 'flex', gap: '.5rem', marginTop: '.6rem', flexWrap: 'wrap' }}>
              <input
                id="qb-redeem-code"
                type="text"
                placeholder={trAuth('addLicensePlaceholder', lang)}
                value={redeemCode}
                onChange={e => setRedeemCode(e.target.value.replace(/\s+/g, '').toUpperCase())}
                style={{ flex: 1, minWidth: '11rem', height: '2.45rem', border: '2px solid var(--bd)', background: 'var(--paper)', color: 'var(--tx)', padding: '0 .7rem', fontFamily: 'var(--mono)', direction: 'ltr', textAlign: 'left' }}
              />
              <button
                type="button"
                id="qb-redeem-btn"
                className="btn sm teal"
                disabled={redeemSubmitting}
                onClick={handleRedeemOnSelect}
              >
                {redeemSubmitting ? trAuth('verifyingBtn', lang) : trAuth('addLicenseBtn', lang)}
              </button>
            </div>
          </details>
        )}
      </div>
    );
  }

  // ================= 2. LOGIN FORM =================
  if (authMode !== 'register') {
    return (
      <div style={{ maxWidth: '26.5rem', margin: '2.2rem auto 3.5rem', background: 'var(--card)', border: '2px solid var(--bd)', boxShadow: '6px 6px 0 var(--sh)', padding: '1.6rem 1.4rem' }}>
        <span className="eyebrow" style={{ background: '#FFFFFF', color: '#0F1720', border: '2px solid #0F1720', padding: '.2rem .55rem', display: 'inline-block', fontWeight: 800, marginBottom: '.6rem', direction: 'ltr' }}>
          MEDICAL QnQ · QUESTIONS &amp; QUIZZES
        </span>
        <h1 style={{ fontSize: '1.5rem', marginBottom: '.4rem' }}>{trAuth('loginTitle', lang)}</h1>
        <p style={{ fontSize: '.85rem', color: 'var(--muted)', marginBottom: '1.1rem' }}>{trAuth('loginDesc', lang)}</p>
        {displayError && (
          <div className="trap" style={{ margin: '0 0 1rem', fontWeight: 700 }}>
            {displayError}
            {canOfferLoginSelfReset && (
              <div style={{ marginTop: '.55rem' }}>
                <button
                  type="button"
                  id="qb-self-reset-login-btn"
                  className="btn sm teal"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => submitLoginRequest(true)}
                >
                  {trAuth('selfResetLoginBtn', lang)}
                </button>
              </div>
            )}
          </div>
        )}
        <form
          id="qb-login-form"
          method="post"
          action="#"
          autoComplete="off"
          noValidate
          onSubmit={e => {
            e.preventDefault();
            submitLoginRequest(false);
          }}
        >
          <label htmlFor="qb-user" style={labelStyle}>{trAuth('uniIdLabel', lang)}</label>
          <input
            id="qb-user"
            type="text"
            autoComplete="off"
            required
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder={trAuth('uniIdPlaceholder', lang)}
            style={inputStyleLtr}
          />
          <label htmlFor="qb-pass" style={labelStyle}>{trAuth('passwordLabel', lang)}</label>
          <PasswordField
            id="qb-pass"
            value={password}
            onChange={setPassword}
            placeholder={trAuth('passwordPlaceholder', lang)}
            autoComplete="current-password"
            required
            lang={lang}
          />
          <button
            type="submit"
            id="qb-btn"
            className="btn teal"
            style={{ width: '100%', justifyContent: 'center', marginTop: '.2rem' }}
            disabled={submitting}
            onClick={e => {
              e.preventDefault();
              submitLoginRequest(false);
            }}
          >
            {submitting ? trAuth('verifyingBtn', lang) : trAuth('loginContinueBtn', lang)}
          </button>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.55rem', marginTop: '.65rem' }}>
            <button
              type="button"
              id="qb-open-register-btn"
              className="btn rust"
              style={{ width: '100%', justifyContent: 'center', fontSize: '.83rem', padding: '.52rem .5rem' }}
              onClick={() => {
                setCanOfferLoginSelfReset(false);
                setLoginError('');
                setAuthMode('register');
              }}
            >
              {trAuth('registerOpenBtn', lang)}
            </button>
            <button
              type="button"
              id="qb-guest-login-btn"
              className="btn alt"
              style={{ width: '100%', justifyContent: 'center', fontSize: '.83rem', padding: '.52rem .5rem' }}
              onClick={() => {
                setCanOfferLoginSelfReset(false);
                setLoginError('');
                setPendingSession({
                  isGuest: true,
                  allowedCourses: availableCourses || []
                });
                setAuthMode('select_course');
              }}
            >
              {trAuth('guestModeBtn', lang)}
            </button>
          </div>

          {isPreviewDemo && (
            <div
              style={{
                marginTop: '1rem',
                paddingTop: '.85rem',
                borderTop: '2px dashed var(--bd)',
                display: 'flex',
                flexDirection: 'column',
                gap: '.5rem'
              }}
            >
              <div
                style={{
                  fontSize: '.72rem',
                  fontWeight: 800,
                  color: 'var(--muted)',
                  textAlign: 'center',
                  textTransform: 'uppercase',
                  letterSpacing: '.04em'
                }}
              >
                {lang === 'fa'
                  ? '⚡ ابزارهای اختصاصی دمو Dev Server (در سرور اصلی غیرفعال است)'
                  : '⚡ Dev Server Demo Tools (Disabled on Production Server)'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.5rem' }}>
                <button
                  type="button"
                  id="qb-demo-bypass-btn"
                  className="btn mustard"
                  style={{
                    width: '100%',
                    justifyContent: 'center',
                    fontSize: '.8rem',
                    padding: '.5rem .45rem'
                  }}
                  onClick={() => loginPreviewDemoOneClick()}
                >
                  {lang === 'fa' ? '🎓 صفحه دانشجو (۱-کلیک)' : '🎓 1-Click Student Portal'}
                </button>
                <a
                  href={demoAdminPath || '/cp-demo-preview'}
                  data-hard-nav="1"
                  id="qb-demo-admin-btn"
                  className="btn alt"
                  style={{
                    width: '100%',
                    justifyContent: 'center',
                    fontSize: '.8rem',
                    padding: '.5rem .45rem',
                    textAlign: 'center'
                  }}
                >
                  {lang === 'fa' ? '🛠️ کنترل پنل (۱-کلیک)' : '🛠️ 1-Click Control Panel'}
                </a>
              </div>
            </div>
          )}
        </form>
      </div>
    );
  }

  // ================= 3. REGISTRATION FORM =================
  return (
    <div style={{ maxWidth: '29rem', margin: '1.6rem auto 3.5rem', background: 'var(--card)', border: '2px solid var(--bd)', boxShadow: '6px 6px 0 var(--sh)', padding: '1.6rem 1.4rem' }}>
      <span className="eyebrow" style={{ background: '#FFFFFF', color: '#0F1720', border: '2px solid #0F1720', padding: '.2rem .55rem', display: 'inline-block', fontWeight: 800, marginBottom: '.6rem', direction: 'ltr' }}>
        MEDICAL QnQ · REGISTRATION
      </span>
      <h1 style={{ fontSize: '1.45rem', marginBottom: '.35rem' }}>{trAuth('regTitle', lang)}</h1>
      <p style={{ fontSize: '.84rem', color: 'var(--muted)', marginBottom: '1rem' }}>{trAuth('regDesc', lang)}</p>
      {displayError && (
        <div className="trap" style={{ margin: '0 0 1rem', fontWeight: 700 }}>
          {displayError}
        </div>
      )}
      <form id="qb-register-form" method="post" action="#" autoComplete="off" noValidate onSubmit={handleRegisterSubmit}>
        <label htmlFor="qb-user" style={labelStyle}>{trAuth('uniIdLabel', lang)}</label>
        <input
          id="qb-user"
          type="text"
          required
          value={username}
          onChange={e => setUsername(e.target.value)}
          placeholder={trAuth('uniIdPlaceholder', lang)}
          style={inputStyleLtr}
        />

        <label htmlFor="qb-reg-fullname" style={labelStyle}>{trAuth('fullNameLabel', lang)}</label>
        <input
          id="qb-reg-fullname"
          type="text"
          required
          value={fullName}
          onChange={e => setFullName(e.target.value)}
          placeholder={trAuth('fullNamePlaceholder', lang)}
          style={inputStyleAuto}
        />

        <div className="form-row-2" style={{ marginBottom: '.85rem' }}>
          <div style={{ minWidth: 0 }}>
            <label htmlFor="qb-reg-major" style={labelStyle}>{trAuth('majorLabel', lang)}</label>
            <select
              id="qb-reg-major"
              required
              value={major}
              onChange={e => setMajor(e.target.value)}
              style={{ ...inputStyleAuto, marginBottom: 0, cursor: 'pointer' }}
            >
              <option value="">{trAuth('majorSelectPlaceholder', lang)}</option>
              {MAJOR_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt[lang]}
                </option>
              ))}
            </select>
          </div>
          <div style={{ minWidth: 0 }}>
            <label htmlFor="qb-reg-term" style={labelStyle}>{trAuth('termLabel', lang)}</label>
            <input
              id="qb-reg-term"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              required
              value={term}
              onChange={e => setTerm(normalizeDigitsOnly(e.target.value))}
              placeholder={trAuth('termPlaceholder', lang)}
              style={{ ...inputStyleLtr, marginBottom: 0 }}
            />
          </div>
        </div>

        <label htmlFor="qb-code" style={labelStyle}>{trAuth('licenseCodeLabel', lang)}</label>
        <input
          id="qb-code"
          type="text"
          required
          value={licenseCode}
          onChange={e => setLicenseCode(e.target.value.replace(/\s+/g, '').toUpperCase())}
          placeholder="XXX-XXXXXX-XXXXXX"
          style={{ width: '100%', height: '2.6rem', border: '2px solid var(--bd)', background: 'var(--paper)', color: 'var(--tx)', padding: '0 .8rem', fontFamily: 'var(--mono)', marginBottom: '.85rem', direction: 'ltr', textAlign: 'left' }}
        />

        <div className="form-row-2" style={{ marginBottom: '.4rem' }}>
          <div style={{ minWidth: 0 }}>
            <label htmlFor="qb-reg-pass" style={labelStyle}>{trAuth('choosePasswordLabel', lang)}</label>
            <PasswordField
              id="qb-reg-pass"
              value={regPass1}
              onChange={setRegPass1}
              placeholder={trAuth('choosePasswordPlaceholder', lang)}
              autoComplete="new-password"
              required
              lang={lang}
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <label htmlFor="qb-reg-pass2" style={labelStyle}>{trAuth('confirmPasswordLabel', lang)}</label>
            <PasswordField
              id="qb-reg-pass2"
              value={regPass2}
              onChange={setRegPass2}
              placeholder={trAuth('confirmPasswordPlaceholder', lang)}
              autoComplete="new-password"
              required
              lang={lang}
            />
          </div>
        </div>

        <PasswordChecklist
          id="qb-reg-pwchecks"
          password={regPass1}
          confirmPassword={regPass2}
          includeMatch
          lang={lang}
        />

        <label htmlFor="qb-reg-ref" style={labelStyle}>{trAuth('referralCodeLabel', lang)}</label>
        <input
          id="qb-reg-ref"
          type="text"
          value={referralCode}
          onChange={e => setReferralCode(e.target.value)}
          placeholder={trAuth('referralCodePlaceholder', lang)}
          style={{ ...inputStyleLtr, marginBottom: '1.1rem' }}
        />

        <button
          type="submit"
          id="qb-reg-btn"
          className="btn teal"
          style={{ width: '100%', justifyContent: 'center' }}
          disabled={submitting}
        >
          {submitting ? trAuth('verifyingBtn', lang) : trAuth('registerSubmitBtn', lang)}
        </button>
        <button
          type="button"
          id="qb-back-login-btn"
          className="btn alt"
          style={{ width: '100%', justifyContent: 'center', marginTop: '.55rem' }}
          onClick={() => {
            setAuthMode('login');
            setLoginError('');
          }}
        >
          {trAuth('backToLogin', lang)}
        </button>
      </form>
    </div>
  );
}
