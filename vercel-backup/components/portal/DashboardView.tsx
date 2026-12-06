'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useQnQ } from '@/lib/qnq-context';
import {
  MAJOR_OPTIONS,
  faNum,
  normalizeMajorValue,
  trApp,
  trAuth,
  translateServerError
} from '@/lib/i18n';
import {
  getDeviceId,
  normalizeDigitsOnly,
  normalizePasswordInput,
  parseCourseSlug,
  safeConfirm,
  validatePasswordClient
} from '@/lib/qnq-utils';
import { Icon } from '@/components/ui/Icons';
import { PasswordChecklist, PasswordField } from '@/components/ui/PasswordField';
import { FooterNote } from './QuestionCard';

type SettingsTopicTab =
  | 'profile'
  | 'licenses'
  | 'appearance'
  | 'reading'
  | 'backup';

export function DashboardView() {
  const {
    course,
    lang,
    pageDir,
    qDir,
    prefs,
    setLang,
    setPageDir,
    setQDir,
    updatePrefs,
    isGuestMode,
    availableCourses,
    setAvailableCourses,
    setSwitchModalOpen,
    exportBackup,
    importBackup,
    resetAllProgress,
    resetAllMarks,
    showToast,
    logout
  } = useQnQ();

  const [profData, setProfData] = useState<any>(null);
  const [fullName, setFullName] = useState<string>('');
  const [major, setMajor] = useState<string>('');
  const [term, setTerm] = useState<string>('');
  const [referralCode, setReferralCode] = useState<string>('');
  const [curPass, setCurPass] = useState<string>('');
  const [newPass, setNewPass] = useState<string>('');
  const [confPass, setConfPass] = useState<string>('');
  const [profMsg, setProfMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [profSaving, setProfSaving] = useState<boolean>(false);

  const [devMsg, setDevMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [devResetting, setDevResetting] = useState<boolean>(false);

  const [licCode, setLicCode] = useState<string>('');
  const [licMsg, setLicMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [licRedeeming, setLicRedeeming] = useState<boolean>(false);

  const [activeTopicTab, setActiveTopicTab] = useState<SettingsTopicTab>('profile');

  const loadDashboardProfileFromServer = useCallback(async () => {
    if (isGuestMode || typeof window === 'undefined') return;
    const tok = localStorage.getItem('qb_auth_token') || '';
    if (!tok) return;
    try {
      const res = await fetch('/api/proxy?action=profile', {
        method: 'GET',
        headers: { Authorization: `Bearer ${tok}` },
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && (data.success || data.ok || data.username || data.user)) {
        const normalizedUser = data.user || {
          universityId:
            data.username ||
            localStorage.getItem('qb_uni_id') ||
            localStorage.getItem('qb_saved_user') ||
            '',
          fullName: data.fullName || '',
          major: data.major || '',
          term: data.term || '',
          referralCode: data.referralCode || '',
          myReferralCode: data.myReferralCode || '',
          referredCount: data.referredCount || 0
        };
        const merged = { ...data, user: normalizedUser };
        setProfData(merged);
        setFullName(normalizedUser.fullName || '');
        setMajor(normalizeMajorValue(normalizedUser.major || ''));
        setTerm(String(normalizedUser.term || '').replace(/[^0-9]/g, ''));
        setReferralCode(normalizedUser.referralCode || '');
        localStorage.setItem('qb_student_profile', JSON.stringify(normalizedUser));
        if (normalizedUser.myReferralCode) {
          localStorage.setItem('qb_my_ref_code', normalizedUser.myReferralCode);
        }
        if (Array.isArray(data.allowedCourses)) {
          localStorage.setItem('qb_allowed_courses', JSON.stringify(data.allowedCourses));
          setAvailableCourses(data.allowedCourses);
        }
      }
    } catch (e) {}
  }, [isGuestMode, setAvailableCourses]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = JSON.parse(localStorage.getItem('qb_student_profile') || 'null');
        if (cached) {
          setFullName(cached.fullName || course?.fullName || '');
          setMajor(normalizeMajorValue(cached.major || course?.major || ''));
          setTerm(String(cached.term || course?.term || '').replace(/[^0-9]/g, ''));
          setReferralCode(cached.referralCode || course?.referralCode || '');
        } else if (course) {
          setFullName(course.fullName || localStorage.getItem('qb_saved_fullname') || '');
          setMajor(normalizeMajorValue(course.major || localStorage.getItem('qb_saved_major') || ''));
          setTerm(
            String(course.term || localStorage.getItem('qb_saved_term') || '').replace(
              /[^0-9]/g,
              ''
            )
          );
          setReferralCode(course.referralCode || '');
        }
      } catch (e) {}
    }
    loadDashboardProfileFromServer();
  }, [course, loadDashboardProfileFromServer]);

  let allowedSlugs: string[] = [];
  if (profData && Array.isArray(profData.allowedCourses) && profData.allowedCourses.length) {
    allowedSlugs = profData.allowedCourses
      .map((x: any) => (typeof x === 'string' ? x : x?.slug || ''))
      .filter(Boolean);
  } else if (availableCourses.length) {
    allowedSlugs = availableCourses
      .map(x => (typeof x === 'string' ? x : x?.slug || ''))
      .filter(Boolean);
  }
  if (course && allowedSlugs.indexOf(course.slug) === -1) {
    allowedSlugs.push(course.slug);
  }

  const uniId =
    profData?.user?.universityId ||
    profData?.username ||
    course?.username ||
    (typeof window !== 'undefined' &&
      (localStorage.getItem('qb_uni_id') || localStorage.getItem('qb_saved_user'))) ||
    '—';
  const myRefCode =
    profData?.user?.myReferralCode ||
    profData?.myReferralCode ||
    course?.myReferralCode ||
    (typeof window !== 'undefined' && localStorage.getItem('qb_my_ref_code')) ||
    '—';
  const refCnt =
    profData?.user?.referredCount ??
    profData?.referredCount ??
    course?.referredCount ??
    0;

  const rawDev = profData?.deviceReset || {
    canReset: true,
    daysRemaining: 0,
    lastDeviceReset: null
  };
  const dev = {
    canReset:
      rawDev.canReset !== undefined
        ? !!rawDev.canReset
        : rawDev.canResetDevice !== undefined
        ? !!rawDev.canResetDevice
        : true,
    daysRemaining:
      rawDev.daysRemaining !== undefined ? rawDev.daysRemaining : rawDev.daysLeft || 0,
    lastDeviceReset: rawDev.lastDeviceReset || rawDev.lastResetAt || null
  };
  const regDev =
    profData?.registeredDevice ||
    rawDev?.registeredDevice ||
    course?.registeredDevice ||
    null;

  const curDevLabel =
    regDev && regDev.deviceLabel
      ? regDev.deviceLabel
      : lang === 'fa'
      ? 'مرورگر فعلی شما'
      : 'Current Browser';
  const curDevMeta =
    regDev && regDev.lastSeen
      ? `${regDev.ip ? `IP: ${regDev.ip} · ` : ''}${regDev.lastSeen}`
      : '';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfMsg(null);

    const fName = fullName.trim();
    const maj = normalizeMajorValue(major);
    const trm = normalizeDigitsOnly(term);
    const ref = referralCode.trim();
    const cPw = normalizePasswordInput(curPass);
    const nPw = normalizePasswordInput(newPass);
    const cfPw = normalizePasswordInput(confPass);

    if (!fName || !maj || !trm) {
      setProfMsg({
        text:
          lang === 'fa'
            ? 'لطفاً نام، رشته و ترم (عدد) را کامل وارد کنید.'
            : 'Please fill in Full Name, Major, and numeric Semester.',
        ok: false
      });
      return;
    }

    if (nPw) {
      const pwErr = validatePasswordClient(nPw, lang);
      if (pwErr) {
        setProfMsg({ text: translateServerError(pwErr, lang), ok: false });
        return;
      }
      if (nPw !== cfPw) {
        setProfMsg({
          text:
            lang === 'fa'
              ? 'رمز عبور جدید و تکرار آن یکسان نیستند.'
              : 'New password and confirmation do not match.',
          ok: false
        });
        return;
      }
    }

    setProfSaving(true);
    try {
      const tok = localStorage.getItem('qb_auth_token') || '';
      const res = await fetch('/api/proxy?action=update_profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify({
          universityId: uniId,
          fullName: fName,
          major: maj,
          term: trm,
          referralCode: ref,
          currentPassword: cPw || undefined,
          newPassword: nPw || undefined
        })
      });
      const data = await res.json();
      if (res.ok && (data.success || data.ok)) {
        localStorage.setItem('qb_saved_fullname', fName);
        localStorage.setItem('qb_saved_major', maj);
        localStorage.setItem('qb_saved_term', trm);
        setCurPass('');
        setNewPass('');
        setConfPass('');
        setProfMsg({
          text:
            lang === 'fa'
              ? 'اطلاعات شما با موفقیت ذخیره شد.'
              : 'Profile updated successfully.',
          ok: true
        });
      } else {
        setProfMsg({
          text: translateServerError(data.error || 'Error', lang),
          ok: false
        });
      }
    } catch (err) {
      setProfMsg({
        text: lang === 'fa' ? 'خطا در ارتباط با سرور' : 'Server connection error',
        ok: false
      });
    } finally {
      setProfSaving(false);
    }
  };

  const handleResetDevice = async () => {
    const confirmMsg =
      lang === 'fa'
        ? 'آیا مطمئن هستید؟ پس از ریست قفل دستگاه، تا ۱۵ روز آینده امکان ریست مجدد نخواهید داشت.'
        : 'Reset your device lock now? You can only use this self-service reset once every 15 days.';
    if (!safeConfirm(confirmMsg)) return;

    setDevResetting(true);
    setDevMsg(null);
    try {
      const tok = localStorage.getItem('qb_auth_token') || '';
      const curDeviceId = getDeviceId();
      const res = await fetch('/api/proxy?action=reset_device', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify({
          universityId: uniId,
          deviceId: curDeviceId,
          newDeviceId: curDeviceId
        })
      });
      const data = await res.json();
      if (res.ok && (data.success || data.ok)) {
        setDevMsg({
          text:
            lang === 'fa'
              ? 'قفل دستگاه شما با موفقیت ریست شد.'
              : 'Device lock reset successfully.',
          ok: true
        });
        loadDashboardProfileFromServer();
      } else {
        setDevMsg({
          text: translateServerError(data.error || 'Error', lang),
          ok: false
        });
      }
    } catch (err) {
      setDevMsg({
        text: lang === 'fa' ? 'خطا در ارتباط با سرور' : 'Server connection error',
        ok: false
      });
    } finally {
      setDevResetting(false);
    }
  };

  const handleRedeemLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    const licenseKey = licCode.trim().toUpperCase();
    if (!licenseKey) return;

    setLicRedeeming(true);
    setLicMsg(null);
    try {
      const tok = localStorage.getItem('qb_auth_token') || '';
      const res = await fetch('/api/proxy?action=redeem_license', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify({
          universityId: uniId,
          licenseCode: licenseKey,
          licenseKey,
          deviceId: getDeviceId()
        })
      });
      const data = await res.json();
      if (res.ok && (data.success || data.ok)) {
        setLicCode('');
        if (Array.isArray(data.allowedCourses)) {
          localStorage.setItem('qb_allowed_courses', JSON.stringify(data.allowedCourses));
          setAvailableCourses(data.allowedCourses);
        }
        setLicMsg({
          text:
            lang === 'fa'
              ? 'لایسنس جدید با موفقیت به حساب شما اضافه شد.'
              : 'New license added to your account.',
          ok: true
        });
        loadDashboardProfileFromServer();
      } else {
        setLicMsg({
          text: translateServerError(data.error || 'Error', lang),
          ok: false
        });
      }
    } catch (err) {
      setLicMsg({
        text: lang === 'fa' ? 'خطا در ارتباط با سرور' : 'Server connection error',
        ok: false
      });
    } finally {
      setLicRedeeming(false);
    }
  };

  const topicTabs: { id: SettingsTopicTab; label: string; icon: string }[] = [
    {
      id: 'profile',
      label: lang === 'fa' ? 'پروفایل و امنیت' : 'Profile & Security',
      icon: 'user'
    },
    {
      id: 'licenses',
      label: lang === 'fa' ? 'لایسنس‌ها و دستگاه' : 'Licenses & Device',
      icon: 'star'
    },
    {
      id: 'appearance',
      label: lang === 'fa' ? 'ظاهر و زبان' : 'Appearance & Language',
      icon: 'gear'
    },
    {
      id: 'reading',
      label: lang === 'fa' ? 'اندازه متن و مطالعه' : 'Text Size & Reading',
      icon: 'sliders'
    },
    {
      id: 'backup',
      label: lang === 'fa' ? 'پشتیبان‌گیری و بازنشانی' : 'Backup & Reset',
      icon: 'dl'
    }
  ];

  const cardFlexStyle: React.CSSProperties = {
    flex: '1 1 24rem',
    minWidth: 'min(100%, 20rem)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between'
  };

  return (
    <>
      <header className="opener g-navy" style={{ marginBottom: '1rem' }}>
        <i className="d1"></i>
        <i className="d2"></i>
        <i className="d3"></i>
        <p className="eyebrow">
          {lang === 'fa' ? 'مدیریت حساب و تنظیمات سامانه' : 'ACCOUNT & PORTAL SETTINGS'}
        </p>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '.75rem',
            flexWrap: 'wrap'
          }}
        >
          <div>
            <h1 style={{ margin: 0 }}>
              {lang === 'fa' ? 'پروفایل و تنظیمات سامانه' : 'Profile & Portal Settings'}
            </h1>
            <p className="meta" style={{ marginTop: '.25rem', marginBottom: 0 }}>
              {lang === 'fa'
                ? 'مدیریت موضوعی مشخصات دانشجویی، لایسنس‌ها، قفل دستگاه، ظاهر، زبان، اندازه متن و فایل پشتیبان.'
                : 'Thematic settings for student profile, licenses, device lock, appearance, language, text size, and backups.'}
            </p>
          </div>
          <Link className="btn mustard sm" href="/analytics">
            <Icon name="chart" />{' '}
            {lang === 'fa' ? 'مشاهده صفحه تحلیل عملکرد' : 'Open Performance Analytics'}
          </Link>
        </div>
      </header>

      {/* Thematic Topic Tabs (Each tab is a separate dedicated section) */}
      <div
        className="chips"
        style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '.45rem' }}
        role="tablist"
      >
        {topicTabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTopicTab === tab.id}
            className={`chip${activeTopicTab === tab.id ? ' on' : ''}`}
            style={{
              flex: '1 1 auto',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '.4rem',
              textAlign: 'center',
              padding: '.15rem .85rem'
            }}
            onClick={() => setActiveTopicTab(tab.id)}
          >
            <Icon name={tab.icon} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TOPIC 1: STUDENT PROFILE & SECURITY */}
      {activeTopicTab === 'profile' && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1.1rem',
            alignItems: 'stretch'
          }}
        >
          {isGuestMode ? (
            <div
              className="dash-card"
              style={{ ...cardFlexStyle, borderColor: 'var(--mustard)' }}
            >
              <div>
                <h3>
                  <Icon name="user" /> {trApp('dashProfileHeading', lang)}
                </h3>
                <p className="stnote" style={{ marginBottom: '.9rem' }}>
                  {trApp('dashGuestNotice', lang)}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn teal"
                  style={{ flex: '1 1 auto' }}
                  onClick={() => logout()}
                >
                  {trApp('guestLockLoginBtn', lang)}
                </button>
                <button
                  type="button"
                  className="btn alt"
                  style={{ flex: '1 1 auto' }}
                  onClick={() => setSwitchModalOpen(true)}
                >
                  {trApp('switchCourse', lang)}
                </button>
              </div>
            </div>
          ) : (
            <div className="dash-card" id="dash-profile-card" style={cardFlexStyle}>
              <div>
                <h3>
                  <Icon name="user" /> {trApp('dashProfileHeading', lang)}
                </h3>

                {/* Exclusive Referral Box */}
                <div
                  style={{
                    background: 'var(--mustard-s)',
                    border: '2px solid var(--bd)',
                    padding: '.75rem .9rem',
                    marginBottom: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '.75rem',
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: '.76rem',
                        fontWeight: 800,
                        color: 'var(--ink-2)',
                        textTransform: 'uppercase'
                      }}
                    >
                      {trApp('dashMyRefCodeLbl', lang)}
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: '1.15rem',
                        fontWeight: 900,
                        letterSpacing: '.06em',
                        color: 'var(--tx)',
                        direction: 'ltr',
                        display: 'inline-block',
                        marginTop: '.15rem'
                      }}
                    >
                      {myRefCode}
                    </div>
                    <div
                      style={{
                        fontSize: '.78rem',
                        color: 'var(--muted)',
                        marginTop: '.2rem'
                      }}
                    >
                      {trApp('dashReferredCountLbl', lang)} <b>{faNum(refCnt, lang)}</b>{' '}
                      {trApp('dashReferredPeopleUnit', lang)}
                    </div>
                  </div>
                  {myRefCode && myRefCode !== '—' && (
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => {
                        if (navigator.clipboard) {
                          navigator.clipboard
                            .writeText(myRefCode)
                            .then(() => showToast(trApp('dashCodeCopied', lang)))
                            .catch(() => {});
                        }
                      }}
                    >
                      {trApp('dashCopyCodeBtn', lang)}
                    </button>
                  )}
                </div>

                <form id="dash-profile-form" autoComplete="off" onSubmit={handleSaveProfile}>
                  <div className="dash-form-row">
                    <div>
                      <label>{trApp('dashUniIdLbl', lang)}</label>
                      <input
                        type="text"
                        value={uniId}
                        disabled
                        style={{ direction: 'ltr', textAlign: 'left' }}
                      />
                    </div>
                    <div>
                      <label htmlFor="dp-fullname">{trApp('dashFullNameLbl', lang)}</label>
                      <input
                        id="dp-fullname"
                        type="text"
                        value={fullName}
                        onChange={e => setFullName(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="dash-form-row">
                    <div>
                      <label htmlFor="dp-major">{trApp('dashMajorLbl', lang)}</label>
                      <select
                        id="dp-major"
                        value={major}
                        onChange={e => setMajor(e.target.value)}
                        style={{ cursor: 'pointer' }}
                        required
                      >
                        <option value="">{trAuth('majorSelectPlaceholder', lang)}</option>
                        {MAJOR_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>
                            {opt[lang]}
                          </option>
                        ))}
                        {major && !MAJOR_OPTIONS.some(opt => opt.value === major) && (
                          <option value={major}>{major}</option>
                        )}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dp-term">{trApp('dashTermLbl', lang)}</label>
                      <input
                        id="dp-term"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={term}
                        onChange={e => setTerm(normalizeDigitsOnly(e.target.value))}
                        style={{ direction: 'ltr', textAlign: 'left' }}
                        required
                      />
                    </div>
                  </div>
                  <div style={{ marginBottom: '.75rem' }}>
                    <label
                      htmlFor="dp-ref"
                      style={{
                        display: 'block',
                        fontSize: '.78rem',
                        fontWeight: 700,
                        marginBottom: '.25rem',
                        color: 'var(--ink-2)'
                      }}
                    >
                      {trApp('dashRefCodeLbl', lang)}
                    </label>
                    <input
                      id="dp-ref"
                      type="text"
                      value={referralCode}
                      onChange={e => setReferralCode(e.target.value)}
                      style={{
                        width: '100%',
                        height: '2.45rem',
                        border: '2px solid var(--bd)',
                        background: 'var(--paper)',
                        color: 'var(--tx)',
                        padding: '0 .7rem',
                        font: 'inherit',
                        direction: 'ltr',
                        textAlign: 'left'
                      }}
                    />
                  </div>

                  <details
                    style={{
                      marginBottom: '.85rem',
                      border: '1.5px dashed var(--bd)',
                      padding: '.65rem .8rem',
                      background: 'var(--paper)'
                    }}
                  >
                    <summary
                      style={{
                        cursor: 'pointer',
                        fontWeight: 800,
                        fontSize: '.84rem',
                        color: 'var(--ink-2)'
                      }}
                    >
                      {lang === 'fa'
                        ? 'تغییر رمز عبور (اختیاری)'
                        : 'Change Password (Optional)'}
                    </summary>
                    <div
                      className="dash-form-row"
                      style={{ marginTop: '.65rem', marginBottom: '.35rem' }}
                    >
                      <div>
                        <label htmlFor="dp-curpass">{trApp('dashCurPassLbl', lang)}</label>
                        <PasswordField
                          id="dp-curpass"
                          value={curPass}
                          onChange={setCurPass}
                          placeholder="••••••"
                          autoComplete="current-password"
                          height="2.45rem"
                          marginBottom="0"
                          lang={lang}
                        />
                      </div>
                      <div>
                        <label htmlFor="dp-newpass">{trApp('dashNewPassLbl', lang)}</label>
                        <PasswordField
                          id="dp-newpass"
                          value={newPass}
                          onChange={setNewPass}
                          placeholder={
                            lang === 'fa'
                              ? 'حداقل ۸ کاراکتر (Aa1@)'
                              : 'Min 8 chars (Aa1@)'
                          }
                          autoComplete="new-password"
                          height="2.45rem"
                          marginBottom="0"
                          lang={lang}
                        />
                      </div>
                    </div>
                    <div style={{ marginTop: '.55rem' }}>
                      <label
                        htmlFor="dp-confpass"
                        style={{
                          display: 'block',
                          fontSize: '.78rem',
                          fontWeight: 700,
                          marginBottom: '.25rem',
                          color: 'var(--ink-2)'
                        }}
                      >
                        {lang === 'fa' ? 'تکرار رمز عبور جدید' : 'Confirm New Password'}
                      </label>
                      <PasswordField
                        id="dp-confpass"
                        value={confPass}
                        onChange={setConfPass}
                        placeholder={
                          lang === 'fa' ? 'تکرار رمز جدید' : 'Re-enter new password'
                        }
                        autoComplete="new-password"
                        height="2.45rem"
                        marginBottom=".4rem"
                        lang={lang}
                      />
                    </div>
                    <PasswordChecklist
                      id="dp-pwchecks"
                      password={newPass}
                      confirmPassword={confPass}
                      includeMatch
                      lang={lang}
                    />
                  </details>

                  <div
                    style={{
                      display: 'flex',
                      gap: '.6rem',
                      alignItems: 'center',
                      flexWrap: 'wrap'
                    }}
                  >
                    <button
                      type="submit"
                      className="btn teal"
                      id="dp-save-btn"
                      disabled={profSaving}
                    >
                      {profSaving ? '...' : trApp('dashSaveProfileBtn', lang)}
                    </button>
                    {profMsg && (
                      <span
                        style={{
                          fontSize: '.82rem',
                          fontWeight: 700,
                          color: profMsg.ok ? 'var(--teal)' : 'var(--rust)'
                        }}
                      >
                        {profMsg.text}
                      </span>
                    )}
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TOPIC 2: COURSE LICENSES & DEVICE LOCK */}
      {activeTopicTab === 'licenses' && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1.1rem',
            alignItems: 'stretch'
          }}
        >
          <div className="dash-card" id="dash-courses-card" style={cardFlexStyle}>
            <div>
              <h3>
                <Icon name="star" /> {trApp('dashLicensesHeading', lang)}
              </h3>
              <p className="stnote" style={{ marginBottom: '.65rem' }}>
                {lang === 'fa'
                  ? 'فهرست دروس فعال‌شده روی حساب شما و ثبت کد لایسنس جدید.'
                  : 'Courses activated on your account and new license key redemption.'}
              </p>
              <div
                style={{
                  display: 'flex',
                  gap: '.32rem',
                  flexWrap: 'wrap',
                  marginBottom: '.85rem'
                }}
              >
                {allowedSlugs.map(slug => {
                  const p = parseCourseSlug(slug);
                  return (
                    <span
                      key={slug}
                      style={{
                        fontSize: '.67rem',
                        fontWeight: 700,
                        lineHeight: 1.3,
                        padding: '.14rem .44rem',
                        background: 'var(--ink-s)',
                        color: 'var(--muted)',
                        border: '1px solid var(--line)',
                        borderRadius: '3px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '.22rem'
                      }}
                    >
                      {p.prettyTitle}
                    </span>
                  );
                })}
              </div>
              {!isGuestMode && (
                <>
                  <form
                    id="dash-redeem-form"
                    style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}
                    onSubmit={handleRedeemLicense}
                  >
                    <input
                      id="dp-lic-code"
                      type="text"
                      placeholder={trApp('dashNewLicensePlaceholder', lang)}
                      value={licCode}
                      onChange={e =>
                        setLicCode(e.target.value.replace(/\s+/g, '').toUpperCase())
                      }
                      style={{
                        flex: 1,
                        minWidth: '150px',
                        height: '2.4rem',
                        border: '2px solid var(--bd)',
                        background: 'var(--paper)',
                        color: 'var(--tx)',
                        padding: '0 .7rem',
                        fontFamily: 'var(--mono)',
                        direction: 'ltr',
                        textAlign: 'left'
                      }}
                      required
                    />
                    <button
                      type="submit"
                      className="btn sm teal"
                      id="dp-lic-btn"
                      disabled={licRedeeming}
                    >
                      {licRedeeming ? '...' : trApp('dashRedeemBtn', lang)}
                    </button>
                  </form>
                  {licMsg && (
                    <div
                      style={{
                        fontSize: '.82rem',
                        fontWeight: 700,
                        marginTop: '.45rem',
                        color: licMsg.ok ? 'var(--teal)' : 'var(--rust)'
                      }}
                    >
                      {licMsg.text}
                    </div>
                  )}
                </>
              )}
            </div>

            <div
              style={{
                marginTop: '.9rem',
                paddingTop: '.75rem',
                borderTop: '1.5px dashed var(--line)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '.5rem'
              }}
            >
              <button
                type="button"
                className="btn sm alt"
                style={{ flex: '1 1 auto' }}
                onClick={() => setSwitchModalOpen(true)}
              >
                {trApp('switchCourse', lang)}
              </button>
              <button
                type="button"
                className="btn sm red"
                style={{ flex: '1 1 auto' }}
                onClick={() => {
                  if (safeConfirm(trAuth('confirmLogout', lang))) logout();
                }}
              >
                {trApp('logoutBtn', lang)}
              </button>
            </div>
          </div>

          {!isGuestMode && (
            <div className="dash-card" id="dash-device-card" style={cardFlexStyle}>
              <div>
                <h3>
                  <Icon name="gear" /> {trApp('dashDeviceHeading', lang)}
                </h3>
                <p className="stnote" style={{ marginBottom: '.65rem' }}>
                  {trApp('dashDeviceDesc', lang)}
                </p>
                <div className="device-info-box">
                  <div>
                    <span className="lbl">
                      {lang === 'fa' ? 'دستگاه فعال:' : 'Active Device:'}
                    </span>{' '}
                    <span className="val">{curDevLabel}</span>
                  </div>
                  {curDevMeta && (
                    <div>
                      <span className="lbl">
                        {lang === 'fa' ? 'آخرین فعالیت:' : 'Last Active:'}
                      </span>{' '}
                      <span className="val">{curDevMeta}</span>
                    </div>
                  )}
                </div>
                <div className="dash-kv">
                  <span>{lang === 'fa' ? 'وضعیت ریست قفل:' : 'Reset Status:'}</span>
                  <b style={{ color: dev.canReset ? 'var(--teal)' : 'var(--rust)' }}>
                    {dev.canReset
                      ? trApp('dashDeviceCanReset', lang)
                      : `${trApp('dashDeviceCooldown', lang)} (${faNum(
                          dev.daysRemaining || 15,
                          lang
                        )} ${trApp('dashDaysLeft', lang)})`}
                  </b>
                </div>
              </div>
              <div
                style={{
                  marginTop: '.75rem',
                  paddingTop: '.65rem',
                  borderTop: '1.5px dashed var(--line)',
                  display: 'flex',
                  gap: '.6rem',
                  alignItems: 'center',
                  flexWrap: 'wrap'
                }}
              >
                <button
                  type="button"
                  className="btn sm rust"
                  style={{ flex: '1 1 auto' }}
                  id="dp-reset-dev-btn"
                  disabled={!dev.canReset || devResetting}
                  onClick={handleResetDevice}
                >
                  {devResetting ? '...' : trApp('dashDeviceResetBtn', lang)}
                </button>
                {devMsg && (
                  <span
                    style={{
                      fontSize: '.82rem',
                      fontWeight: 700,
                      color: devMsg.ok ? 'var(--teal)' : 'var(--rust)'
                    }}
                  >
                    {devMsg.text}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TOPIC 3: APPEARANCE, LANGUAGE & DIRECTION */}
      {activeTopicTab === 'appearance' && (
        <div className="dash-card" id="dash-appearance-card">
          <h3>
            <Icon name="gear" />{' '}
            {lang === 'fa' ? 'تنظیمات ظاهر، زبان و جهت نمایش' : 'Appearance, Language & Direction'}
          </h3>
          <p className="stnote" style={{ marginBottom: '.65rem' }}>
            {lang === 'fa'
              ? 'شخصی‌سازی تم رنگی، زبان منوها و جهت چینش صفحه و سؤالات.'
              : 'Customize color theme, interface language, and page/question layout direction.'}
          </p>

          <div className="strow" style={{ paddingTop: '.35rem' }}>
            <div>
              <div className="lbl">{trApp('appearanceLbl', lang)}</div>
              <div className="sub">{trApp('appearanceSub', lang)}</div>
            </div>
            <div className="seg">
              <button
                type="button"
                className={prefs.theme === 'auto' ? 'on' : ''}
                onClick={() => updatePrefs({ theme: 'auto' })}
              >
                {trApp('themeAuto', lang)}
              </button>
              <button
                type="button"
                className={prefs.theme === 'light' ? 'on' : ''}
                onClick={() => updatePrefs({ theme: 'light' })}
              >
                {trApp('themeLight', lang)}
              </button>
              <button
                type="button"
                className={prefs.theme === 'dark' ? 'on' : ''}
                onClick={() => updatePrefs({ theme: 'dark' })}
              >
                {trApp('themeDark', lang)}
              </button>
            </div>
          </div>

          <div className="strow">
            <div>
              <div className="lbl">{lang === 'fa' ? 'زبان رابط کاربری' : 'Interface Language'}</div>
              <div className="sub">
                {lang === 'fa'
                  ? 'تغییر زبان منوها و دکمه‌های سامانه'
                  : 'Switch portal menus and labels between English and Persian'}
              </div>
            </div>
            <div className="seg">
              <button
                type="button"
                className={lang === 'fa' ? 'on' : ''}
                onClick={() => setLang('fa', true)}
              >
                فارسی (FA)
              </button>
              <button
                type="button"
                className={lang === 'en' ? 'on' : ''}
                onClick={() => setLang('en', true)}
              >
                English (EN)
              </button>
            </div>
          </div>

          <div className="strow">
            <div>
              <div className="lbl">{trApp('pageDirLbl', lang)}</div>
              <div className="sub">{trApp('pageDirSub', lang)}</div>
            </div>
            <div className="seg">
              <button
                type="button"
                className={pageDir === 'rtl' ? 'on' : ''}
                onClick={() => setPageDir('rtl')}
              >
                {trApp('dirRtlBtn', lang)}
              </button>
              <button
                type="button"
                className={pageDir === 'ltr' ? 'on' : ''}
                onClick={() => setPageDir('ltr')}
              >
                {trApp('dirLtrBtn', lang)}
              </button>
            </div>
          </div>

          <div className="strow" style={{ borderBottom: 0 }}>
            <div>
              <div className="lbl">{trApp('qDirLbl', lang)}</div>
              <div className="sub">{trApp('qDirSub', lang)}</div>
            </div>
            <div className="seg">
              <button
                type="button"
                className={qDir === 'rtl' ? 'on' : ''}
                onClick={() => setQDir('rtl')}
              >
                {trApp('dirRtlBtn', lang)}
              </button>
              <button
                type="button"
                className={qDir === 'ltr' ? 'on' : ''}
                onClick={() => setQDir('ltr')}
              >
                {trApp('dirLtrBtn', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOPIC 4: TEXT SIZE & READING PREFERENCES */}
      {activeTopicTab === 'reading' && (
        <div className="dash-card" id="dash-reading-card">
          <h3>
            <Icon name="sliders" />{' '}
            {lang === 'fa' ? 'تنظیمات اندازه متن و مطالعه' : 'Text Size & Reading Preferences'}
          </h3>
          <p className="stnote" style={{ marginBottom: '.65rem' }}>
            {lang === 'fa'
              ? 'تنظیم اندازه فونت سؤالات (گام‌های ۵ درصدی) و نحوه نمایش درس‌نامه‌ها.'
              : 'Adjust question reading font size in 5% steps and configure lesson box behavior.'}
          </p>

          <div className="strow" style={{ paddingTop: '.35rem' }}>
            <div>
              <div className="lbl">{trApp('textSizeLbl', lang)}</div>
              <div className="sub">{trApp('textSizeSub', lang)}</div>
            </div>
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
                  lineHeight: 1,
                  cursor: prefs.fs <= 85 ? 'default' : 'pointer',
                  opacity: prefs.fs <= 85 ? 0.45 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                −
              </button>
              <button
                type="button"
                title={lang === 'fa' ? 'کلیک برای بازنشانی به ۱۰۰٪' : 'Click to reset to 100%'}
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
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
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
                  lineHeight: 1,
                  cursor: prefs.fs >= 140 ? 'default' : 'pointer',
                  opacity: prefs.fs >= 140 ? 0.45 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                +
              </button>
            </div>
          </div>

          <div className="strow" style={{ borderBottom: 0 }}>
            <div>
              <div className="lbl">{trApp('autoOpenLessonLbl', lang)}</div>
              <div className="sub">{trApp('autoOpenLessonSub', lang)}</div>
            </div>
            <label className="chk" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={prefs.open}
                onChange={e => updatePrefs({ open: e.target.checked })}
              />{' '}
              {trApp('enabledLbl', lang)}
            </label>
          </div>

          <div
            style={{
              marginTop: '.75rem',
              padding: '.65rem .85rem',
              background: 'var(--paper)',
              border: '1.5px dashed var(--bd)',
              fontSize: `${(prefs.fs || 100) * 0.0088}rem`,
              lineHeight: 1.6,
              color: 'var(--ink-2)'
            }}
          >
            {lang === 'fa'
              ? `نمونه اندازه متن سؤالات با مقیاس فعلی (${faNum(prefs.fs, 'fa')}٪): با دکمه‌های + و − می‌توانید اندازه متن را ۵٪ به ۵٪ تغییر دهید.`
              : `Sample question reading size at ${prefs.fs}%: use the − and + buttons to step font size by 5%.`}
          </div>
        </div>
      )}

      {/* TOPIC 5: BACKUP & PROGRESS RESET */}
      {activeTopicTab === 'backup' && (
        <div className="dash-card" id="dash-backup-card">
          <h3>
            <Icon name="dl" />{' '}
            {lang === 'fa' ? 'پشتیبان‌گیری و بازنشانی اطلاعات' : 'Backup & Progress Reset'}
          </h3>
          <p className="stnote" style={{ marginBottom: '.65rem' }}>
            {lang === 'fa'
              ? 'دریافت خروجی پشتیبان (JSON)، بازیابی سوابق از فایل و یا پاکسازی تاریخچه پاسخ‌ها.'
              : 'Export your study history to JSON, restore from backup, or clear saved progress.'}
          </p>

          <div className="strow" style={{ paddingTop: '.35rem' }}>
            <div>
              <div className="lbl">{trApp('backupLbl', lang)}</div>
              <div className="sub">{trApp('backupSub', lang)}</div>
            </div>
            <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn sm teal" onClick={exportBackup}>
                <Icon name="dl" /> {trApp('downloadBtn', lang)}
              </button>
              <label className="btn sm alt" style={{ cursor: 'pointer' }}>
                <Icon name="ul" /> {trApp('importBtn', lang)}
                <input
                  type="file"
                  accept="application/json"
                  hidden
                  onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) importBackup(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          <div className="strow" style={{ borderBottom: 0 }}>
            <div>
              <div className="lbl">{trApp('resetLbl', lang)}</div>
              <div className="sub">{trApp('resetSub', lang)}</div>
            </div>
            <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn sm alt"
                onClick={resetAllProgress}
              >
                <Icon name="trash" /> {trApp('clearProgressBtn', lang)}
              </button>
              <button
                type="button"
                className="btn sm alt"
                onClick={resetAllMarks}
              >
                <Icon name="trash" /> {trApp('clearSavedBtn', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      <FooterNote />
    </>
  );
}
