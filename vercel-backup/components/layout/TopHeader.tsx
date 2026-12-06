'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQnQ } from '@/lib/qnq-context';
import { faNum, trApp, trAuth } from '@/lib/i18n';
import { pct, safeConfirm, statsFor } from '@/lib/qnq-utils';
import { Icon } from '@/components/ui/Icons';

export function SidebarNav() {
  const {
    bootStatus,
    course,
    qdata,
    lang,
    setLang,
    toggleTheme,
    st,
    sessQs,
    exams,
    isGuestMode,
    syncStatus,
    syncProgressToServer,
    setSwitchModalOpen,
    logout,
    activePath,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen
  } = useQnQ();

  const [sessionsOpen, setSessionsOpen] = useState(true);
  const [collectionsOpen, setCollectionsOpen] = useState(true);

  if (bootStatus !== 'authenticated') return null;

  const pathname = activePath || '/';
  const sessions = qdata?.sessions || [];
  const qs = qdata?.questions || [];
  const allStats = statsFor(qs.map(q => q.id), st.a);
  const markedCount = isGuestMode ? 0 : Object.keys(st.m).length;
  const repCount = qs.filter(q => (q.exams || []).length >= 3).length;

  const navItems: {
    href: string;
    label: string;
    icon: string;
    re: RegExp;
    badge?: string | number;
  }[] = [
    {
      href: '/',
      label: trApp('navHome', lang),
      icon: 'home',
      re: /^\/?$/
    },
    {
      href: '/sessions',
      label: trApp('navSessions', lang),
      icon: 'list',
      re: /^\/(sessions|s\/)/,
      badge: sessions.length ? faNum(sessions.length, lang) : undefined
    },
    {
      href: '/exams',
      label: trApp('navExams', lang),
      icon: 'exam',
      re: /^\/(exams|e\/|run|r\/)/,
      badge: exams.length ? faNum(exams.length, lang) : undefined
    },
    {
      href: '/builder',
      label: trApp('navBuilder', lang),
      icon: 'sliders',
      re: /^\/builder/
    },
    {
      href: '/saved',
      label: trApp('navSaved', lang),
      icon: 'star',
      re: /^\/(saved|list\/marked)/,
      badge: markedCount > 0 ? faNum(markedCount, lang) : undefined
    },
    {
      href: '/traps',
      label: trApp('navTraps', lang),
      icon: 'bolt',
      re: /^\/traps/
    },
    {
      href: '/analytics',
      label: lang === 'fa' ? 'تحلیل عملکرد' : 'Analytics',
      icon: 'chart',
      re: /^\/analytics/
    },
    {
      href: '/dashboard',
      label: lang === 'fa' ? 'پروفایل و تنظیمات' : 'Profile & Settings',
      icon: 'user',
      re: /^\/(dashboard|settings)/
    }
  ];

  const handleLogoutClick = () => {
    if (isGuestMode || safeConfirm(trApp('confirmLogout', lang))) {
      logout();
    }
  };

  const courseTitle = course?.title || qdata?.title || 'Medical QnQ';
  const userFullName =
    course?.fullName ||
    (typeof window !== 'undefined' && localStorage.getItem('qb_saved_fullname')) ||
    (isGuestMode ? (lang === 'fa' ? 'کاربر مهمان' : 'Guest User') : 'Student');
  const userUniId = isGuestMode
    ? 'GUEST'
    : course?.username ||
      (typeof window !== 'undefined' &&
        (localStorage.getItem('qb_uni_id') || localStorage.getItem('qb_saved_user'))) ||
      'Student';

  return (
    <>
      {mobileMenuOpen && (
        <div
          className="qnq-sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`qnq-sidebar${sidebarCollapsed ? ' is-collapsed' : ''}${
          mobileMenuOpen ? ' is-mobile-open' : ''
        }`}
        id="qnq-sidebar"
        aria-label={trAuth('menuAria', lang)}
      >
        {/* Top Brand + Collapse/Close Sidebar Button */}
        <div className="qnq-sb-head">
          <Link className="brand qnq-sb-brand" href="/" aria-label={trAuth('homeAria', lang)}>
            <i></i>
            <div className="qnq-sb-brand-txt">
              <span className="qnq-sb-title">Medical QnQ</span>
              <span className="qnq-sb-sub">{courseTitle}</span>
            </div>
          </Link>
          <button
            type="button"
            className="iconbtn qnq-sb-toggle-btn"
            id="sidebar-toggle-btn"
            aria-label={lang === 'fa' ? 'بستن منوی کناری' : 'Collapse Sidebar'}
            title={lang === 'fa' ? 'جمع کردن منوی کناری' : 'Collapse Sidebar'}
            onClick={() => {
              if (typeof window !== 'undefined' && window.innerWidth < 960) {
                setMobileMenuOpen(false);
              } else {
                setSidebarCollapsed(true);
              }
            }}
          >
            <svg
              width={18}
              height={18}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <line x1="9" y1="3" x2="9" y2="21" />
            </svg>
          </button>
        </div>

        {/* Scrollable Navigation Body */}
        <div className="qnq-sb-scroll">
          <div className="qnq-sb-group-lbl">
            {lang === 'fa' ? 'منوی اصلی' : 'Platform'}
          </div>
          <nav className="qnq-sb-nav" id="dnav">
            {navItems.map(item => {
              const isOn = item.re.test(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`qnq-sb-link${isOn ? ' on' : ''}`}
                >
                  <Icon name={item.icon} fill={item.icon === 'star' && isOn} />
                  <span className="qnq-sb-link-txt">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="qnq-sb-badge">{item.badge}</span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Collapsible Course Sessions Tree (modeled on Reference Images 3 & 4) */}
          {sessions.length > 0 && (
            <div className="qnq-sb-section">
              <button
                type="button"
                className="qnq-sb-sec-toggle"
                onClick={() => setSessionsOpen(v => !v)}
              >
                <span>{trApp('navSessions', lang)}</span>
                <span className="qnq-sb-caret">{sessionsOpen ? '▾' : '▸'}</span>
              </button>
              {sessionsOpen && (
                <div className="qnq-sb-tree">
                  {sessions.map((s, idx) => {
                    const sIds = sessQs(s.id).map(q => q.id);
                    const stS = statsFor(sIds, st.a);
                    const p = pct(stS.done, stS.total);
                    const dotColor =
                      stS.total > 0 && stS.done >= stS.total
                        ? 'green'
                        : stS.done === 0
                        ? 'gray'
                        : p < 50
                        ? 'orange'
                        : 'yellow';
                    const href = `/s/${s.id}`;
                    const isOn = pathname === href;
                    return (
                      <Link
                        key={s.id}
                        href={href}
                        className={`qnq-sb-sublink${isOn ? ' on' : ''}`}
                      >
                        <span className="qnq-sb-dot" data-color={dotColor} />
                        <span className="qnq-sb-subtxt">
                          {faNum(idx + 1, lang)}. {s.title}
                        </span>
                        <span className="qnq-sb-submeta">
                          {p > 0 ? `${faNum(p, lang)}%` : faNum(sIds.length, lang)}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Smart Collections Section (modeled on Reference Image 2's Documents / Data Library) */}
          <div className="qnq-sb-section">
            <button
              type="button"
              className="qnq-sb-sec-toggle"
              onClick={() => setCollectionsOpen(v => !v)}
            >
              <span>{trApp('myCollection', lang)}</span>
              <span className="qnq-sb-caret">{collectionsOpen ? '▾' : '▸'}</span>
            </button>
            {collectionsOpen && (
              <div className="qnq-sb-tree">
                <Link
                  href="/list/wrong"
                  className={`qnq-sb-sublink${pathname === '/list/wrong' ? ' on' : ''}`}
                >
                  <Icon name="x" />
                  <span className="qnq-sb-subtxt">{trApp('kindWrong', lang)}</span>
                  <span className="qnq-sb-submeta">{faNum(allStats.no, lang)}</span>
                </Link>
                <Link
                  href="/list/repeated"
                  className={`qnq-sb-sublink${pathname === '/list/repeated' ? ' on' : ''}`}
                >
                  <Icon name="fire" />
                  <span className="qnq-sb-subtxt">{trApp('kindRepeated', lang)}</span>
                  <span className="qnq-sb-submeta">{faNum(repCount, lang)}</span>
                </Link>
                <Link
                  href="/list/unanswered"
                  className={`qnq-sb-sublink${pathname === '/list/unanswered' ? ' on' : ''}`}
                >
                  <Icon name="list" />
                  <span className="qnq-sb-subtxt">{trApp('kindUnanswered', lang)}</span>
                  <span className="qnq-sb-submeta">{faNum(allStats.left, lang)}</span>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Footer: Quick Toggles + User Profile Card */}
        <div className="qnq-sb-foot">
          <div className="qnq-sb-util-row">
            <button
              type="button"
              className="qnq-sb-util-btn"
              onClick={() => setLang(lang === 'fa' ? 'en' : 'fa', true)}
            >
              {lang === 'fa' ? 'EN · English' : 'فا · فارسی'}
            </button>
            <button
              type="button"
              className="qnq-sb-util-btn"
              onClick={toggleTheme}
            >
              {lang === 'fa' ? 'تغییر تم ☾/☀' : 'Theme ☾/☀'}
            </button>
          </div>

          <div className="qnq-sb-user">
            <Link href="/dashboard" className="qnq-sb-user-info">
              <div className="qnq-sb-avatar">
                {(userFullName || 'U').trim().charAt(0).toUpperCase()}
              </div>
              <div className="qnq-sb-user-meta">
                <div className="qnq-sb-user-name">{userFullName}</div>
                <div className="qnq-sb-user-id">{userUniId}</div>
              </div>
            </Link>
            <button
              type="button"
              className="qnq-sb-logout"
              title={trAuth('logoutTitle', lang)}
              onClick={handleLogoutClick}
            >
              <svg
                width={16}
                height={16}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

export function TopHeader() {
  const {
    bootStatus,
    course,
    qdata,
    lang,
    setLang,
    toggleTheme,
    syncStatus,
    syncProgressToServer,
    isGuestMode,
    logout,
    activePath,
    navigate,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    isPreviewDemo,
    demoAdminPath,
    loginPreviewDemoOneClick
  } = useQnQ();

  const pathname = activePath || '/';
  const [searchVal, setSearchVal] = useState('');
  const searchTimerRef = useRef<any>(null);

  const isAuthenticated = bootStatus === 'authenticated';

  useEffect(() => {
    if (pathname.startsWith('/search/')) {
      const q = decodeURIComponent(pathname.slice('/search/'.length));
      setSearchVal(q);
    } else if (pathname === '/search') {
      setSearchVal('');
    }
  }, [pathname]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = searchVal.trim();
    navigate(v ? `/search/${encodeURIComponent(v)}` : '/search');
  };

  const handleSearchInput = (val: string) => {
    setSearchVal(val);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      const v = val.trim();
      const inSearch = pathname.startsWith('/search');
      if (inSearch) {
        navigate(v ? `/search/${encodeURIComponent(v)}` : '/search', true);
      } else if (v) {
        navigate(`/search/${encodeURIComponent(v)}`);
      }
    }, 180);
  };

  const handleLogoutClick = () => {
    if (isGuestMode || safeConfirm(trApp('confirmLogout', lang))) {
      logout();
    }
  };

  const syncBtnClass = `iconbtn syncbtn${
    syncStatus === 'syncing' ? ' syncing' : syncStatus === 'offline' ? ' offline' : ''
  }`;
  const syncLabel =
    syncStatus === 'syncing'
      ? trApp('syncingLbl', lang)
      : syncStatus === 'offline'
      ? trApp('syncOffLbl', lang)
      : trApp('syncOkLbl', lang);

  // Compute current breadcrumb title for workspace bar
  const getBreadcrumbLabel = () => {
    if (pathname === '/' || pathname === '') return trApp('navHome', lang);
    if (pathname.startsWith('/sessions') || pathname.startsWith('/s/')) return trApp('navSessions', lang);
    if (pathname.startsWith('/exams') || pathname.startsWith('/e/') || pathname.startsWith('/run/') || pathname.startsWith('/r/'))
      return trApp('navExams', lang);
    if (pathname.startsWith('/builder')) return trApp('navBuilder', lang);
    if (pathname.startsWith('/saved') || pathname === '/list/marked') return trApp('navSaved', lang);
    if (pathname.startsWith('/traps')) return trApp('navTraps', lang);
    if (pathname.startsWith('/analytics'))
      return lang === 'fa' ? 'تحلیل عملکرد' : 'Performance Analytics';
    if (pathname.startsWith('/dashboard') || pathname.startsWith('/settings'))
      return lang === 'fa' ? 'پروفایل و تنظیمات' : 'Profile & Settings';
    if (pathname.startsWith('/search')) return trAuth('searchLabel', lang);
    return trApp('myCollection', lang);
  };

  // Unauthenticated pre-login header
  if (!isAuthenticated) {
    return (
      <header className="top">
        <div className="wrap">
          <Link className="brand" href="/" aria-label={trAuth('homeAria', lang)}>
            <i></i>
            <span className="l" id="brand-long">Medical QnQ</span>
            <span className="s" id="brand-short">QnQ</span>
          </Link>

          {isPreviewDemo && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '.35rem', marginInlineStart: 'auto' }}>
              <button
                type="button"
                id="top-demo-student-btn"
                className="btn sm"
                style={{ minHeight: 'var(--ctrl-h)', padding: '0 .55rem', fontSize: '.75rem', whiteSpace: 'nowrap' }}
                onClick={() => loginPreviewDemoOneClick()}
              >
                {lang === 'fa' ? '🎓 صفحه دانشجو' : '🎓 Student'}
              </button>
              <a
                href={demoAdminPath || '/cp-demo-preview'}
                data-hard-nav="1"
                id="top-demo-admin-btn"
                className="btn sm alt"
                style={{ minHeight: 'var(--ctrl-h)', padding: '0 .55rem', fontSize: '.75rem', whiteSpace: 'nowrap' }}
              >
                {lang === 'fa' ? '🛠️ کنترل پنل' : '🛠️ Control Panel'}
              </a>
            </div>
          )}

          <button
            type="button"
            className="iconbtn langbtn"
            id="top-lang-btn"
            data-lbl={lang === 'fa' ? 'en' : 'fa'}
            aria-label={trAuth('langBtnTitle', lang)}
            title={trAuth('langBtnTitle', lang)}
            style={isPreviewDemo ? undefined : { marginInlineStart: 'auto' }}
            onClick={() => setLang(lang === 'fa' ? 'en' : 'fa', true)}
          >
            {trAuth('langBtnLabel', lang)}
          </button>

          <button
            type="button"
            className="iconbtn"
            id="top-theme-btn"
            aria-label={trAuth('themeBtnTitle', lang)}
            title={trAuth('themeBtnTitle', lang)}
            onClick={toggleTheme}
          >
            <svg
              width={18}
              height={18}
              className="ico-moon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
            <svg
              width={18}
              height={18}
              className="ico-sun"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          </button>

          <Link
            className="iconbtn"
            id="top-settings-btn"
            href="/settings"
            aria-label={trAuth('settingsTitle', lang)}
            title={trAuth('settingsTitle', lang)}
          >
            <svg
              width={18}
              height={18}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </Link>
        </div>
      </header>
    );
  }

  const courseName = course?.title || course?.name || qdata?.title || 'Medical QnQ';

  // Authenticated Workspace Top Bar (modeled on Reference Images 3 & 4)
  return (
    <header className="top qnq-workspace-top">
      <div className="qnq-top-inner">
        {/* 3-line Hamburger Open Button (shown only when sidebar is collapsed/closed) */}
        <button
          type="button"
          className={`iconbtn qnq-sb-open-btn${sidebarCollapsed ? ' is-desktop-visible' : ''}${
            !mobileMenuOpen ? ' is-mobile-visible' : ''
          }`}
          id="sidebar-open-btn"
          aria-label={lang === 'fa' ? 'باز کردن منو' : 'Open Sidebar'}
          title={lang === 'fa' ? 'باز کردن منوی کناری' : 'Open Sidebar Navigation'}
          onClick={() => {
            if (typeof window !== 'undefined' && window.innerWidth < 960) {
              setSidebarCollapsed(false);
              setMobileMenuOpen(true);
            } else {
              setSidebarCollapsed(false);
            }
          }}
        >
          <svg
            width={18}
            height={18}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <span
          className={`qnq-top-divider qnq-sb-open-divider${
            sidebarCollapsed ? ' is-desktop-visible' : ''
          }${!mobileMenuOpen ? ' is-mobile-visible' : ''}`}
          aria-hidden="true"
        />

        {/* Breadcrumb Trail */}
        <div className="qnq-breadcrumb">
          <Link href="/" className="qnq-bc-root" id="brand-long">
            {courseName}
          </Link>
          <span className="qnq-bc-sep">›</span>
          <span className="qnq-bc-cur" id="brand-short">
            {getBreadcrumbLabel()}
          </span>
        </div>

        {/* Right/End Toolbar: Search + Cloud Sync + Lang + Theme + Dashboard/Settings + Logout */}
        <div className="qnq-top-actions">
          <form
            className="searchbox"
            id="sform"
            role="search"
            autoComplete="off"
            onSubmit={handleSearchSubmit}
          >
            <label className="sr" htmlFor="sq" id="sq-label">
              {trAuth('searchLabel', lang)}
            </label>
            <input
              id="sq"
              type="search"
              enterKeyHint="search"
              placeholder={lang === 'fa' ? 'جستجو...' : 'Search...'}
              value={searchVal}
              onChange={e => handleSearchInput(e.target.value)}
            />
            <svg
              width={16}
              height={16}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
          </form>

          {isPreviewDemo && (
            <a
              href={demoAdminPath || '/cp-demo-preview'}
              data-hard-nav="1"
              id="top-demo-admin-btn"
              className="btn sm"
              style={{
                minHeight: 'var(--ctrl-h)',
                padding: '0 .6rem',
                fontSize: '.75rem',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
              title={lang === 'fa' ? 'ورود ۱-کلیکی به کنترل پنل (فقط دمو)' : '1-Click Control Panel (Dev Demo Only)'}
            >
              {lang === 'fa' ? '🛠️ کنترل پنل' : '🛠️ Control Panel'}
            </a>
          )}

          {!isGuestMode && (
            <button
              type="button"
              className={syncBtnClass}
              id="top-sync-btn"
              style={{ display: 'inline-flex' }}
              aria-label="Cloud Sync Status"
              title="Click to sync progress to server"
              onClick={() => syncProgressToServer(false)}
            >
              {syncStatus !== 'offline' ? (
                <svg
                  width={17}
                  height={17}
                  className="sync-ico-ok"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
                  <polyline points="9 14 11.5 16.5 16 12" />
                </svg>
              ) : (
                <svg
                  width={17}
                  height={17}
                  className="sync-ico-off"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22.61 16.95A5 5 0 0 0 18 10h-1.26a8 8 0 0 0-7.05-6M5 5a8 8 0 0 0 4 15h9a5 5 0 0 0 1.7-.3" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              )}
              <span className="sync-lbl" id="top-sync-lbl">
                {syncLabel}
              </span>
            </button>
          )}

          <Link
            className="iconbtn"
            id="top-settings-btn"
            href="/dashboard"
            aria-label={trAuth('settingsTitle', lang)}
            title={trAuth('settingsTitle', lang)}
          >
            <svg
              width={18}
              height={18}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </Link>

          <button
            type="button"
            className="iconbtn"
            id="top-logout-btn"
            style={{
              display: 'inline-flex',
              background: 'var(--rust-s)',
              color: 'var(--rust)'
            }}
            aria-label={trAuth('logoutTitle', lang)}
            title={trAuth('logoutTitle', lang)}
            onClick={handleLogoutClick}
          >
            <svg
              width={18}
              height={18}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}

