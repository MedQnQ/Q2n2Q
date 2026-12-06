'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  CourseInfo,
  DirCode,
  ExamAttempt,
  GlobalPrefs,
  LangCode,
  PendingSession,
  QData,
  QuestionItem,
  SessionItem,
  StudyState,
  ThemeMode
} from './types';
import {
  LANG_COURSE_KEY,
  LANG_KEY,
  PDIR_KEY,
  PREF_KEY,
  QDIR_COURSE_KEY,
  QDIR_KEY,
  parseCourseSlug,
  safeConfirm
} from './qnq-utils';
import { faNum, trApp, trAuth } from './i18n';

export interface DerivedExam {
  slug: string;
  name: string;
  color: string;
  items: { id: string; n: number }[];
}

export interface ResolvedList {
  key: string;
  title: string;
  eyebrow: string;
  ids: string[];
  nums?: Record<string, number>;
  color: string;
  session?: SessionItem;
  exam?: DerivedExam;
  custom?: boolean;
  limitMs?: number;
}

export interface BuilderConfig {
  sess: string[];
  type: string;
  count: number;
  timeMode: 'auto' | 'free' | 'custom';
  customMin: number;
  shuffle: boolean;
}

export interface SavedDisplayConfig {
  incQ: boolean;
  incNote: boolean;
  incAns: boolean;
  incLesson: boolean;
}

interface QnQContextValue {
  // Boot & Auth
  bootStatus: 'booting' | 'unauthenticated' | 'loading_qdata' | 'authenticated';
  authMode: 'login' | 'register' | 'select_course';
  setAuthMode: (m: 'login' | 'register' | 'select_course') => void;
  pendingSession: PendingSession | null;
  setPendingSession: React.Dispatch<React.SetStateAction<PendingSession | null>>;
  availableCourses: (string | { slug: string; title?: string })[];
  setAvailableCourses: React.Dispatch<React.SetStateAction<(string | { slug: string; title?: string })[]>>;
  loginError: string;
  setLoginError: (msg: string) => void;
  broadcastMsg: string;
  setBroadcastMsg: (msg: string) => void;
  loginBannerMsg: string;
  watermarkText: string;
  bootCourseSession: (prefetchedData?: any) => Promise<void>;
  logout: (msg?: string) => void;
  switchModalOpen: boolean;
  setSwitchModalOpen: (open: boolean) => void;
  activePath: string;
  navigate: (href: string, replace?: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isPreviewDemo: boolean;
  demoAdminPath: string;
  loginPreviewDemoOneClick: () => Promise<void>;

  // Localization & Preferences
  lang: LangCode;
  pageDir: DirCode;
  qDir: DirCode;
  prefs: GlobalPrefs;
  setLang: (lang: LangCode, isManual?: boolean) => void;
  setPageDir: (dir: DirCode) => void;
  setQDir: (dir: DirCode) => void;
  updatePrefs: (partial: Partial<GlobalPrefs>) => void;
  toggleTheme: () => void;

  // Course & Questions
  qdata: QData | null;
  course: CourseInfo | null;
  byId: Record<string, QuestionItem>;
  sessById: Record<string, SessionItem>;
  exams: DerivedExam[];
  exBySlug: Record<string, DerivedExam>;
  exByName: Record<string, DerivedExam>;
  exSlugOf: (name: string) => string | undefined;
  sessQs: (sessId: string) => QuestionItem[];
  resolveList: (key: string) => ResolvedList | null;
  isGuestMode: boolean;

  // Study State & Actions
  st: StudyState;
  peekSet: Set<string>;
  activeQId: string | null;
  setActiveQId: (id: string | null) => void;
  syncStatus: 'ok' | 'syncing' | 'offline';
  syncProgressToServer: (isSilent?: boolean) => Promise<boolean>;
  pickOption: (qId: string, optIdx: number, mode: 'list' | 'run' | 'review') => void;
  toggleStrike: (qId: string, optIdx: number, mode: 'list' | 'run' | 'review') => void;
  toggleMark: (qId: string) => void;
  togglePeek: (qId: string) => void;
  resetQuestion: (qId: string) => void;
  updateNote: (qId: string, note: string) => void;
  resetSectionList: (key: string) => void;
  resetAllProgress: () => void;
  resetAllMarks: () => void;
  markMistakesFromAttempt: (attId: number | string) => void;
  exportBackup: () => void;
  importBackup: (file: File) => void;

  // Exam & Builder State
  startExam: (key: string, shuffle?: boolean, customLimitMs?: number) => void;
  finishExam: (force?: boolean) => void;
  recordRunPacing: (currentQId?: string | null) => void;
  bldr: BuilderConfig;
  setBldr: React.Dispatch<React.SetStateAction<BuilderConfig>>;
  launchCustomQuiz: (mode: 'timed' | 'practice') => void;
  savedCfg: SavedDisplayConfig;
  setSavedCfg: React.Dispatch<React.SetStateAction<SavedDisplayConfig>>;

  // Toast
  toastMsg: string | null;
  showToast: (msg: string) => void;
}

const QnQContext = createContext<QnQContextValue | null>(null);

const DEFAULT_STUDY_STATE: StudyState = {
  a: {},
  m: {},
  sk: {},
  att: [],
  draft: null,
  custom: null,
  last: null,
  set: { theme: 'auto', fs: 100, open: false }
};

export function QnQProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const nextPathname = usePathname() || '/';
  const [activePath, setActivePath] = useState<string>(nextPathname);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setActivePath(window.location.pathname || nextPathname || '/');
    } else {
      setActivePath(nextPathname || '/');
    }
  }, [nextPathname]);

  const navigate = useCallback((href: string, replace = false) => {
    if (typeof window === 'undefined') {
      if (replace) router.replace(href);
      else router.push(href);
      return;
    }
    const cleanHref = href || '/';
    if (replace) {
      window.history.replaceState({}, '', cleanHref);
    } else {
      window.history.pushState({}, '', cleanHref);
    }
    setActivePath(cleanHref.split('?')[0] || '/');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [router]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      setActivePath(window.location.pathname || '/');
      setMobileMenuOpen(false);
    };
    const onDocClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest ? (target.closest('a') as HTMLAnchorElement | null) : null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || !href.startsWith('/') || href.startsWith('//') || anchor.dataset.hardNav === '1' || anchor.target === '_blank' || anchor.hasAttribute('download')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      navigate(href);
    };
    window.addEventListener('popstate', onPopState);
    document.addEventListener('click', onDocClick, true);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('click', onDocClick, true);
    };
  }, [navigate]);

  const pathname = activePath;

  const [bootStatus, setBootStatus] = useState<'booting' | 'unauthenticated' | 'loading_qdata' | 'authenticated'>('unauthenticated');
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'select_course'>('login');
  const [pendingSession, setPendingSession] = useState<PendingSession | null>(null);
  const [availableCourses, setAvailableCourses] = useState<(string | { slug: string; title?: string })[]>([]);
  const [loginError, setLoginError] = useState<string>('');
  const [broadcastMsg, setBroadcastMsg] = useState<string>('');
  const [loginBannerMsg, setLoginBannerMsg] = useState<string>('');
  const [watermarkText, setWatermarkText] = useState<string>('');
  const [switchModalOpen, setSwitchModalOpen] = useState<boolean>(false);
  const [isPreviewDemo, setIsPreviewDemo] = useState<boolean>(false);
  const [demoAdminPath, setDemoAdminPath] = useState<string>('/cp-demo-preview');

  const [lang, setLangState] = useState<LangCode>('en');
  const [pageDir, setPageDirState] = useState<DirCode>('ltr');
  const [qDir, setQDirState] = useState<DirCode>('ltr');
  const [prefs, setPrefs] = useState<GlobalPrefs>({ theme: 'auto', fs: 100, open: false });

  const [qdata, setQdata] = useState<QData | null>(null);
  const [course, setCourse] = useState<CourseInfo | null>(null);
  const [st, setSt] = useState<StudyState>(DEFAULT_STUDY_STATE);
  const [peekSet, setPeekSet] = useState<Set<string>>(new Set());
  const [activeQId, setActiveQId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'ok' | 'syncing' | 'offline'>('ok');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [bldr, setBldr] = useState<BuilderConfig>({
    sess: [],
    type: 'all',
    count: 20,
    timeMode: 'auto',
    customMin: 20,
    shuffle: true
  });

  const [savedCfg, setSavedCfg] = useState<SavedDisplayConfig>({
    incQ: true,
    incNote: true,
    incAns: false,
    incLesson: false
  });

  const stRef = useRef<StudyState>(st);
  stRef.current = st;
  const courseRef = useRef<CourseInfo | null>(course);
  courseRef.current = course;
  const qdataRef = useRef<QData | null>(qdata);
  qdataRef.current = qdata;
  const syncDirtyRef = useRef<boolean>(false);
  const syncInFlightRef = useRef<boolean>(false);
  const lastActivityAtRef = useRef<number>(Date.now());
  const lastPingAtRef = useRef<number>(0);
  const lastRunTickRef = useRef<number>(0);
  const toastTimerRef = useRef<any>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

  // Sync HTML attributes for lang, dir, data-qdir, data-theme, --fs
  const applyDOMAttributes = useCallback((l: LangCode, pdir: DirCode, qdir: DirCode, p: GlobalPrefs) => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('lang', l);
    document.documentElement.setAttribute('dir', pdir);
    document.documentElement.setAttribute('data-qdir', qdir);
    document.documentElement.setAttribute('data-theme', p.theme);
    document.documentElement.style.setProperty('--fs', (16 * p.fs / 100) + 'px');
    const mc = document.querySelector('meta[name=theme-color]') as HTMLMetaElement | null;
    const dark = p.theme === 'dark' || (p.theme === 'auto' && window.matchMedia('(prefers-color-scheme:dark)').matches);
    if (mc) mc.content = dark ? '#0f1721' : '#F5F2EA';
  }, []);

  const setLang = useCallback((newLang: LangCode, isManual?: boolean) => {
    const clean: LangCode = newLang === 'fa' ? 'fa' : 'en';
    const newPdir: DirCode = clean === 'fa' ? 'rtl' : 'ltr';
    if (typeof window !== 'undefined') {
      localStorage.setItem(LANG_KEY, clean);
      localStorage.setItem(PDIR_KEY, newPdir);
      if (isManual) {
        localStorage.setItem('qb_manual_lang', clean);
      }
    }
    setLangState(clean);
    setPageDirState(newPdir);
    applyDOMAttributes(clean, newPdir, qDir, prefs);
  }, [applyDOMAttributes, qDir, prefs]);

  const setPageDir = useCallback((dir: DirCode) => {
    const clean: DirCode = dir === 'rtl' ? 'rtl' : 'ltr';
    if (typeof window !== 'undefined') {
      localStorage.setItem(PDIR_KEY, clean);
    }
    setPageDirState(clean);
    applyDOMAttributes(lang, clean, qDir, prefs);
  }, [applyDOMAttributes, lang, qDir, prefs]);

  const setQDir = useCallback((dir: DirCode) => {
    const clean: DirCode = dir === 'rtl' ? 'rtl' : 'ltr';
    if (typeof window !== 'undefined') {
      localStorage.setItem(QDIR_KEY, clean);
    }
    setQDirState(clean);
    applyDOMAttributes(lang, pageDir, clean, prefs);
  }, [applyDOMAttributes, lang, pageDir, prefs]);

  const updatePrefs = useCallback((partial: Partial<GlobalPrefs>) => {
    setPrefs(prev => {
      const next = { ...prev, ...partial };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(PREF_KEY, JSON.stringify(next));
        } catch (e) {}
      }
      setSt(cur => {
        const updated = { ...cur, set: next };
        if (courseRef.current && typeof window !== 'undefined') {
          try {
            localStorage.setItem(`qb_state_${courseRef.current.slug}:v1`, JSON.stringify(updated));
          } catch (e) {}
        }
        return updated;
      });
      applyDOMAttributes(lang, pageDir, qDir, next);
      return next;
    });
  }, [applyDOMAttributes, lang, pageDir, qDir]);

  const toggleTheme = useCallback(() => {
    const curAttr = (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme')) || prefs.theme || 'auto';
    const isDark = curAttr === 'dark' || (curAttr === 'auto' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme:dark)').matches);
    const nextTheme: ThemeMode = isDark ? 'light' : 'dark';
    updatePrefs({ theme: nextTheme });
  }, [prefs.theme, updatePrefs]);

  // Persist StudyState helper
  const saveStudyState = useCallback((updater: (prev: StudyState) => StudyState) => {
    syncDirtyRef.current = true;
    setSt(prev => {
      const next = updater(prev);
      stRef.current = next;
      if (typeof window !== 'undefined' && courseRef.current) {
        try {
          localStorage.setItem(`qb_state_${courseRef.current.slug}:v1`, JSON.stringify(next));
          localStorage.setItem(PREF_KEY, JSON.stringify(next.set));
        } catch (e) {}
      }
      return next;
    });
  }, []);

  const isGuestMode = useMemo(() => {
    if (course && course.isGuest) return true;
    if (typeof window !== 'undefined' && localStorage.getItem('qb_is_guest') === '1') return true;
    return false;
  }, [course]);

  // Cloud Sync
  const syncProgressToServer = useCallback(async (isSilent = false): Promise<boolean> => {
    if (isGuestMode || syncInFlightRef.current || !courseRef.current || !qdataRef.current) return false;
    const token = typeof window !== 'undefined' ? localStorage.getItem('qb_auth_token') : null;
    if (!token) return false;

    syncInFlightRef.current = true;
    if (!isSilent) setSyncStatus('syncing');

    const curSt = stRef.current;
    const qs = qdataRef.current.questions || [];
    let okCnt = 0;
    let noCnt = 0;
    qs.forEach(q => {
      const a = curSt.a[q.id];
      if (a) {
        if (a.ok) okCnt++;
        else noCnt++;
      }
    });

    try {
      const res = await fetch('/api/proxy?action=sync_progress', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          course: courseRef.current.slug,
          totalQs: qs.length,
          answeredCount: okCnt + noCnt,
          correctCount: okCnt,
          wrongCount: noCnt,
          savedCount: Object.keys(curSt.m).length,
          examsCount: curSt.att.length,
          state: {
            a: curSt.a,
            m: curSt.m,
            sk: curSt.sk,
            att: curSt.att.slice(-50),
            last: curSt.last
          }
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.allCoursesSummary && courseRef.current) {
          setCourse(prev => prev ? { ...prev, allCoursesSummary: data.allCoursesSummary } : prev);
        }
        syncDirtyRef.current = false;
        setSyncStatus('ok');
        if (!isSilent) showToast(trApp('syncManualToast', lang));
        return true;
      } else {
        setSyncStatus('offline');
      }
    } catch (e) {
      setSyncStatus('offline');
    } finally {
      syncInFlightRef.current = false;
    }
    return false;
  }, [isGuestMode, lang, showToast]);

  // Logout
  const logout = useCallback((msg?: string) => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('qb_auth_token');
    localStorage.removeItem('qb_active_course');
    localStorage.removeItem('qb_saved_user');
    localStorage.removeItem('qb_uni_id');
    localStorage.removeItem('qb_saved_fullname');
    localStorage.removeItem('qb_saved_major');
    localStorage.removeItem('qb_saved_term');
    localStorage.removeItem('qb_saved_code');
    localStorage.removeItem('qb_is_guest');
    localStorage.removeItem('qb_allowed_courses');
    localStorage.removeItem(LANG_COURSE_KEY);
    localStorage.removeItem(QDIR_COURSE_KEY);
    const manualSaved = localStorage.getItem('qb_manual_lang');
    const uiSaved = localStorage.getItem(LANG_KEY);
    const nextLang: LangCode =
      manualSaved === 'fa' || manualSaved === 'en'
        ? manualSaved
        : uiSaved === 'fa'
          ? 'fa'
          : 'en';
    const nextPdir: DirCode = nextLang === 'fa' ? 'rtl' : 'ltr';
    localStorage.setItem(LANG_KEY, nextLang);
    localStorage.setItem(PDIR_KEY, nextPdir);
    if (msg) sessionStorage.setItem('qb_logout_msg', msg);
    sessionStorage.setItem('qb_preview_logged_out', '1');

    setQdata(null);
    setCourse(null);
    setPendingSession(null);
    setAuthMode('login');
    setSwitchModalOpen(false);
    setWatermarkText('');
    setLangState(nextLang);
    setPageDirState(nextPdir);
    applyDOMAttributes(nextLang, nextPdir, nextPdir, prefs);
    setLoginError(msg || '');
    setBootStatus('unauthenticated');
    navigate('/', true);
  }, [applyDOMAttributes, navigate, prefs]);

  const applyBootData = useCallback((data: any) => {
    if (typeof window === 'undefined' || !data) return;
    if (data.username && data.username !== 'GUEST') {
      localStorage.setItem('qb_saved_user', data.username);
      localStorage.setItem('qb_uni_id', data.username);
    }
    if (data.fullName) localStorage.setItem('qb_saved_fullname', data.fullName);
    if (data.major) localStorage.setItem('qb_saved_major', data.major);
    if (data.term) localStorage.setItem('qb_saved_term', data.term);
    if (data.licenseCode) localStorage.setItem('qb_saved_code', data.licenseCode);
    if (Array.isArray(data.allowedCourses)) {
      localStorage.setItem('qb_allowed_courses', JSON.stringify(data.allowedCourses));
      setAvailableCourses(data.allowedCourses);
    }
    if (data.guest) localStorage.setItem('qb_is_guest', '1');
    else localStorage.removeItem('qb_is_guest');

    const parsed = parseCourseSlug(data.course);
    const courseDefaultLang: LangCode = parsed.langCode === 'fa' ? 'fa' : 'en';
    const courseDefaultDir: DirCode = courseDefaultLang === 'fa' ? 'rtl' : 'ltr';
    if (localStorage.getItem(LANG_COURSE_KEY) !== data.course || !localStorage.getItem(LANG_KEY)) {
      localStorage.setItem(LANG_KEY, courseDefaultLang);
      localStorage.setItem(LANG_COURSE_KEY, data.course);
      localStorage.setItem(PDIR_KEY, courseDefaultDir);
    }
    if (localStorage.getItem(QDIR_COURSE_KEY) !== data.course || !localStorage.getItem(QDIR_KEY)) {
      localStorage.setItem(QDIR_KEY, courseDefaultDir);
      localStorage.setItem(QDIR_COURSE_KEY, data.course);
    }

    const finalLang = (localStorage.getItem(LANG_KEY) === 'fa' ? 'fa' : 'en') as LangCode;
    const finalPdir = (localStorage.getItem(PDIR_KEY) === 'rtl' ? 'rtl' : (finalLang === 'fa' ? 'rtl' : 'ltr')) as DirCode;
    const finalQdir = (localStorage.getItem(QDIR_KEY) === 'rtl' ? 'rtl' : (courseDefaultLang === 'fa' ? 'rtl' : 'ltr')) as DirCode;
    setLangState(finalLang);
    setPageDirState(finalPdir);
    setQDirState(finalQdir);

    const guestMode = !!(data.guest || (data.qdata && data.qdata.isGuestPreview));
    const loadedQData: QData = data.qdata || { title: parsed.prettyTitle, sessions: [], questions: [] };
    const loadedCourse: CourseInfo = {
      slug: data.course,
      title: parsed.prettyTitle,
      name: parsed.courseLabel,
      langCode: parsed.langCode,
      username: data.username || '',
      fullName: data.fullName || '',
      major: data.major || '',
      term: data.term || '',
      referralCode: data.referralCode || '',
      myReferralCode: data.myReferralCode || '',
      referredCount: Number(data.referredCount || 0),
      registeredDevice: data.registeredDevice || null,
      savedProgress: data.savedProgress || null,
      progressUpdatedAt: data.progressUpdatedAt || null,
      allCoursesSummary: data.allCoursesSummary || null,
      allowedCourses: data.allowedCourses || [],
      isGuest: guestMode,
      totalFullQuestions: (data.qdata && data.qdata.totalFullQuestions) || 0
    };

    const key = `qb_state_${loadedCourse.slug}:v1`;
    let localSt: Partial<StudyState> = {};
    try {
      const raw = localStorage.getItem(key);
      if (raw) localSt = JSON.parse(raw);
    } catch (e) {}

    let globalPrf: GlobalPrefs = { theme: 'auto', fs: 100, open: false };
    try {
      const rawP = localStorage.getItem(PREF_KEY);
      if (rawP) {
        const parsedP = JSON.parse(rawP);
        globalPrf = {
          theme: parsedP.theme || 'auto',
          fs: parsedP.fs || 100,
          open: !!parsedP.open
        };
      }
    } catch (e) {}

    const qMap: Record<string, QuestionItem> = {};
    (loadedQData.questions || []).forEach(q => { qMap[q.id] = q; });

    const mergedSt: StudyState = {
      a: { ...(localSt.a || {}) },
      m: { ...(localSt.m || {}) },
      sk: { ...(localSt.sk || {}) },
      att: Array.isArray(localSt.att) ? [...localSt.att] : [],
      draft: localSt.draft || null,
      custom: localSt.custom || null,
      last: localSt.last || null,
      set: { ...globalPrf, ...(localSt.set || {}), ...globalPrf }
    };

    if (!guestMode && loadedCourse.savedProgress && typeof loadedCourse.savedProgress === 'object') {
      const sp = loadedCourse.savedProgress;
      if (sp.a && typeof sp.a === 'object') {
        Object.keys(sp.a).forEach(k => {
          const spAns = sp.a![k];
          if (qMap[k] && spAns && (!mergedSt.a[k] || (spAns.t || 0) > (mergedSt.a[k].t || 0))) {
            mergedSt.a[k] = spAns;
          }
        });
      }
      if (sp.m && typeof sp.m === 'object') {
        Object.keys(sp.m).forEach(k => {
          const spMark = sp.m![k];
          if (qMap[k] && spMark) {
            if (!mergedSt.m[k]) mergedSt.m[k] = spMark;
            else if ((!mergedSt.m[k].n || !mergedSt.m[k].n.trim()) && spMark.n) mergedSt.m[k].n = spMark.n;
          }
        });
      }
      if (sp.sk && typeof sp.sk === 'object') {
        Object.keys(sp.sk).forEach(k => {
          if (qMap[k] && !mergedSt.sk[k] && sp.sk![k]) mergedSt.sk[k] = sp.sk![k];
        });
      }
      if (Array.isArray(sp.att) && sp.att.length) {
        const have = new Set(mergedSt.att.map(x => x.id));
        sp.att.forEach(x => { if (x && x.id && !have.has(x.id)) mergedSt.att.push(x); });
        mergedSt.att.sort((a, b) => a.id - b.id);
      }
      if (!mergedSt.last && sp.last) mergedSt.last = sp.last;
    }

    if (mergedSt.last && mergedSt.last.startsWith('#/')) mergedSt.last = mergedSt.last.slice(1);
    if (mergedSt.last === '/print-sheet' || mergedSt.last === '/list/marked') mergedSt.last = '/saved';

    try {
      localStorage.setItem(key, JSON.stringify(mergedSt));
      sessionStorage.setItem(`qb_qdata_cache_${loadedCourse.slug.toLowerCase()}`, JSON.stringify(data));
    } catch (e) {}

    stRef.current = mergedSt;
    courseRef.current = loadedCourse;
    qdataRef.current = loadedQData;
    setPrefs(mergedSt.set);
    applyDOMAttributes(finalLang, finalPdir, finalQdir, mergedSt.set);
    setQdata(loadedQData);
    setCourse(loadedCourse);
    setSt(mergedSt);
    setBldr(prev => ({
      ...prev,
      sess: (loadedQData.sessions || []).map(s => s.id)
    }));
    if (typeof data.broadcast !== 'undefined') setBroadcastMsg(data.broadcast || '');
    setWatermarkText(data.watermark || '');
    if (data && data.isPreviewBackend === true) {
      setIsPreviewDemo(true);
    }
    setBootStatus('authenticated');
    if (typeof document !== 'undefined') {
      document.title = `${loadedCourse.title} · Medical QnQ`;
    }
  }, [applyDOMAttributes]);

  // Load Pre-login courses & banners
  const loadPreLoginData = useCallback(async (initialErr?: string) => {
    const savedMsg = typeof window !== 'undefined' ? sessionStorage.getItem('qb_logout_msg') : null;
    if (savedMsg && !initialErr) initialErr = savedMsg;
    if (typeof window !== 'undefined') sessionStorage.removeItem('qb_logout_msg');
    if (initialErr) setLoginError(initialErr);

    try {
      const r = await fetch('/api/proxy?action=courses');
      const d = await r.json();
      if (Array.isArray(d.courses)) {
        setAvailableCourses(d.courses);
      }
      if (typeof d.broadcast !== 'undefined') setBroadcastMsg(d.broadcast || '');
      if (typeof d.loginBanner !== 'undefined') setLoginBannerMsg(d.loginBanner || '');

      if (d && d.isPreviewBackend === true) {
        setIsPreviewDemo(true);
        if (typeof d.demoAdminPath === 'string' && d.demoAdminPath) {
          setDemoAdminPath(d.demoAdminPath);
        }
        const wantsDemoStudent =
          typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('demo_student') === '1';
        if (wantsDemoStudent && typeof window !== 'undefined') {
          sessionStorage.removeItem('qb_preview_logged_out');
          try {
            window.history.replaceState({}, '', window.location.pathname || '/');
          } catch (e) {}
        }
        if (
          typeof window !== 'undefined' &&
          (wantsDemoStudent || (!sessionStorage.getItem('qb_preview_logged_out') && !initialErr))
        ) {
          const previewCourse =
            (Array.isArray(d.courses) && d.courses[0]?.slug) || 'pulmonology-tehran-fa';
          const previewToken = `preview_tok_${previewCourse}`;
          localStorage.removeItem('qb_is_guest');
          localStorage.setItem('qb_auth_token', previewToken);
          localStorage.setItem('qb_active_course', previewCourse);
          const qr = await fetch('/api/proxy?action=qdata', {
            headers: { Authorization: `Bearer ${previewToken}` }
          });
          if (qr.ok) {
            const qDataRes = await qr.json();
            applyBootData(qDataRes);
            return;
          }
        }
      } else {
        setIsPreviewDemo(false);
      }
    } catch (e) {
      // Backend unreachable or unconfigured
    }
    setBootStatus('unauthenticated');
  }, [applyBootData]);

  // Boot Course Session
  const bootCourseSession = useCallback(async (prefetchedData?: any) => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('qb_auth_token');
    if (!token) {
      await loadPreLoginData();
      return;
    }

    const activeSlug = localStorage.getItem('qb_active_course');
    if (activeSlug) {
      const preParsed = parseCourseSlug(activeSlug);
      const defLang: LangCode = preParsed.langCode === 'fa' ? 'fa' : 'en';
      const defDir: DirCode = defLang === 'fa' ? 'rtl' : 'ltr';
      if (localStorage.getItem(LANG_COURSE_KEY) !== activeSlug || !localStorage.getItem(LANG_KEY)) {
        localStorage.setItem(LANG_KEY, defLang);
        localStorage.setItem(LANG_COURSE_KEY, activeSlug);
        localStorage.setItem(PDIR_KEY, defDir);
      }
      if (localStorage.getItem(QDIR_COURSE_KEY) !== activeSlug || !localStorage.getItem(QDIR_KEY)) {
        localStorage.setItem(QDIR_KEY, defDir);
        localStorage.setItem(QDIR_COURSE_KEY, activeSlug);
      }
    }

    const curLang = (localStorage.getItem(LANG_KEY) === 'fa' ? 'fa' : 'en') as LangCode;
    const curPdir = (localStorage.getItem(PDIR_KEY) === 'rtl' ? 'rtl' : (curLang === 'fa' ? 'rtl' : 'ltr')) as DirCode;
    const curQdir = (localStorage.getItem(QDIR_KEY) === 'rtl' ? 'rtl' : 'ltr') as DirCode;
    setLangState(curLang);
    setPageDirState(curPdir);
    setQDirState(curQdir);
    applyDOMAttributes(curLang, curPdir, curQdir, prefs);

    // 1. If prefetchedData already contains qdata (e.g., returned from login), boot in 0ms!
    if (prefetchedData && prefetchedData.qdata && Array.isArray(prefetchedData.qdata.questions)) {
      applyBootData(prefetchedData);
      return;
    }

    // 2. If sessionStorage has cached qdata for this course, boot in 0ms and refresh silently!
    let bootedFromCache = false;
    if (activeSlug) {
      try {
        const cachedRaw = sessionStorage.getItem(`qb_qdata_cache_${activeSlug.toLowerCase()}`);
        if (cachedRaw) {
          const cachedData = JSON.parse(cachedRaw);
          if (cachedData && cachedData.qdata && Array.isArray(cachedData.qdata.questions)) {
            applyBootData(cachedData);
            bootedFromCache = true;
          }
        }
      } catch (e) {}
    }

    if (!bootedFromCache) {
      setBootStatus('loading_qdata');
    }

    try {
      const res = await fetch('/api/proxy?action=qdata', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();

      if (!res.ok) {
        localStorage.removeItem('qb_auth_token');
        localStorage.removeItem('qb_is_guest');
        const manualSaved = localStorage.getItem('qb_manual_lang');
        const uiSaved = localStorage.getItem(LANG_KEY);
        const nextLang: LangCode =
          manualSaved === 'fa' || manualSaved === 'en'
            ? manualSaved
            : uiSaved === 'fa'
              ? 'fa'
              : 'en';
        const nextPdir: DirCode = nextLang === 'fa' ? 'rtl' : 'ltr';
        localStorage.setItem(LANG_KEY, nextLang);
        localStorage.setItem(PDIR_KEY, nextPdir);
        setLangState(nextLang);
        setPageDirState(nextPdir);
        applyDOMAttributes(nextLang, nextPdir, nextPdir, prefs);
        await loadPreLoginData(data.error || trAuth('sessionExpired', nextLang));
        return;
      }

      applyBootData(data);
    } catch (err) {
      if (!bootedFromCache) {
        await loadPreLoginData(trAuth('errorLoadingQuestions', curLang));
      }
    }
  }, [applyBootData, applyDOMAttributes, loadPreLoginData, prefs]);

  // Initial mount: load prefs, register service worker, boot
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.search && (window.location.search.includes('username') || window.location.search.includes('password'))) {
      try {
        window.history.replaceState({}, '', window.location.pathname);
      } catch (e) {}
    }
    // Purge any stale preview/demo storage left over from earlier preview sessions
    try {
      const tk = localStorage.getItem('qb_auth_token');
      if (tk === 'preview_mock_token' || tk === 'preview_guest_token') {
        localStorage.removeItem('qb_auth_token');
        localStorage.removeItem('qb_active_course');
        localStorage.removeItem('qb_is_guest');
        localStorage.removeItem('qb_allowed_courses');
        Object.keys(sessionStorage).forEach(k => {
          if (k.startsWith('qb_qdata_cache_')) sessionStorage.removeItem(k);
        });
      }
      if (localStorage.getItem('qb_saved_user') === '140211119999') {
        localStorage.removeItem('qb_saved_user');
      }
      if (localStorage.getItem('qb_uni_id') === '140211119999') {
        localStorage.removeItem('qb_uni_id');
      }
      const fn = localStorage.getItem('qb_saved_fullname');
      if (fn === 'Ali Rezaei' || fn === 'Preview Student') {
        localStorage.removeItem('qb_saved_fullname');
        localStorage.removeItem('qb_saved_major');
        localStorage.removeItem('qb_saved_term');
      }
    } catch (e) {}

    let initPrefs: GlobalPrefs = { theme: 'auto', fs: 100, open: false };
    try {
      const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      initPrefs = { theme: p.theme || 'auto', fs: p.fs || 100, open: !!p.open };
    } catch (e) {}
    setPrefs(initPrefs);

    if (!localStorage.getItem('qb_auth_token')) {
      const manualSaved = localStorage.getItem('qb_manual_lang');
      const uiSaved = localStorage.getItem(LANG_KEY);
      const resolvedLang: LangCode =
        manualSaved === 'fa' || manualSaved === 'en'
          ? manualSaved
          : uiSaved === 'fa'
            ? 'fa'
            : 'en';
      const resolvedPdir: DirCode = resolvedLang === 'fa' ? 'rtl' : 'ltr';
      localStorage.setItem(LANG_KEY, resolvedLang);
      localStorage.setItem(PDIR_KEY, resolvedPdir);
    }

    const initLang = (localStorage.getItem(LANG_KEY) === 'fa' ? 'fa' : 'en') as LangCode;
    const initPdir = (localStorage.getItem(PDIR_KEY) === 'rtl' ? 'rtl' : (initLang === 'fa' ? 'rtl' : 'ltr')) as DirCode;
    const initQdir = (localStorage.getItem(QDIR_KEY) === 'rtl' ? 'rtl' : 'ltr') as DirCode;
    setLangState(initLang);
    setPageDirState(initPdir);
    setQDirState(initQdir);
    applyDOMAttributes(initLang, initPdir, initQdir, initPrefs);

    // Content protection (anti-copy, anti-cut, anti-paste, anti-right-click, anti-inspect)
    try { window.print = function () {}; } catch (e) {}
    const isEditableTarget = (el: EventTarget | null) => {
      if (!el || !(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
    };
    const onCut = (e: ClipboardEvent) => {
      e.preventDefault();
    };
    const onPaste = (e: ClipboardEvent) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };
    const onDragStart = (e: DragEvent) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };
    const onSelectStart = (e: Event) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = (e.key || '').toUpperCase();
      const code = e.code || '';
      const editable = isEditableTarget(e.target);
      const isMod = e.ctrlKey || e.metaKey;
      const isDevTools =
        e.key === 'F12' ||
        code === 'F12' ||
        (e.ctrlKey && e.shiftKey && (['I', 'J', 'C', 'K', 'E'].includes(k) || ['KeyI', 'KeyJ', 'KeyC', 'KeyK', 'KeyE'].includes(code))) ||
        (e.metaKey && e.altKey && (['I', 'J', 'C', 'K', 'U'].includes(k) || ['KeyI', 'KeyJ', 'KeyC', 'KeyK', 'KeyU'].includes(code)));
      const isPageAction =
        isMod &&
        (k === 'P' || code === 'KeyP' || k === 'U' || code === 'KeyU' || k === 'S' || code === 'KeyS');
      const isClipboardOutsideInput =
        !editable &&
        isMod &&
        !e.altKey &&
        (['C', 'X', 'V', 'A'].includes(k) || ['KeyC', 'KeyX', 'KeyV', 'KeyA'].includes(code));

      if (isDevTools || isPageAction || isClipboardOutsideInput) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('copy', onCopy, true);
    document.addEventListener('cut', onCut, true);
    document.addEventListener('paste', onPaste, true);
    document.addEventListener('dragstart', onDragStart, true);
    document.addEventListener('selectstart', onSelectStart, true);
    window.addEventListener('keydown', onKeyDown, true);

    if ('caches' in window) {
      caches.keys().then(ks => {
        ks.forEach(k => {
          if (k !== 'med-qnq-v41') caches.delete(k).catch(() => {});
        });
      }).catch(() => {});
    }

    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      navigator.serviceWorker.register('/sw.js')
        .then(reg => { reg.update().catch(() => {}); })
        .catch(() => {});
    }

    bootCourseSession();
    return () => {
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('copy', onCopy, true);
      document.removeEventListener('cut', onCut, true);
      document.removeEventListener('paste', onPaste, true);
      document.removeEventListener('dragstart', onDragStart, true);
      document.removeEventListener('selectstart', onSelectStart, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3-Minute Smart Activity Heartbeat & 3-Minute Cloud Sync when authenticated
  useEffect(() => {
    if (bootStatus !== 'authenticated' || typeof window === 'undefined') return;

    const markActivity = () => {
      lastActivityAtRef.current = Date.now();
    };
    ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(evt => {
      window.addEventListener(evt, markActivity, { passive: true });
    });

    const sendPing = async () => {
      const tk = localStorage.getItem('qb_auth_token');
      if (!tk) return;
      lastPingAtRef.current = Date.now();
      try {
        if (syncDirtyRef.current && !isGuestMode) {
          syncProgressToServer(true);
        }
        const res = await fetch('/api/proxy?action=ping', {
          headers: { Authorization: `Bearer ${tk}` }
        });
        if (res.status === 401 || res.status === 403) {
          logout(trAuth('sessionEnded', lang));
          return;
        }
        const data = await res.json();
        if (data && typeof data.broadcast !== 'undefined') {
          setBroadcastMsg(data.broadcast || '');
        }
      } catch (e) {}
    };

    const onVisChange = () => {
      if (!document.hidden) {
        markActivity();
        if (Date.now() - lastPingAtRef.current > 60000) {
          sendPing();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    const hbTimer = setInterval(() => {
      if (document.hidden) return;
      if (Date.now() - lastActivityAtRef.current > 210000) return;
      sendPing();
    }, 180000);

    const syncTimer = setInterval(() => {
      if (!document.hidden && syncDirtyRef.current && !isGuestMode) {
        syncProgressToServer(true);
      }
    }, 180000);

    return () => {
      ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(evt => {
        window.removeEventListener(evt, markActivity);
      });
      document.removeEventListener('visibilitychange', onVisChange);
      clearInterval(hbTimer);
      clearInterval(syncTimer);
    };
  }, [bootStatus, isGuestMode, lang, logout, syncProgressToServer]);

  // Derived maps & exams
  const byId = useMemo(() => {
    const map: Record<string, QuestionItem> = {};
    (qdata?.questions || []).forEach(q => { map[q.id] = q; });
    return map;
  }, [qdata]);

  const sessById = useMemo(() => {
    const map: Record<string, SessionItem> = {};
    (qdata?.sessions || []).forEach(s => { map[s.id] = s; });
    return map;
  }, [qdata]);

  const { exams, exBySlug, exByName } = useMemo(() => {
    const qs = qdata?.questions || [];
    const exCounts: Record<string, number> = {};
    qs.forEach(q => (q.exams || []).forEach(e => {
      exCounts[e.name] = (exCounts[e.name] || 0) + 1;
    }));
    const colors = ['navy', 'teal', 'rust', 'mustard'];
    const exDef = Object.keys(exCounts)
      .sort((a, b) => exCounts[b] - exCounts[a])
      .map((n, i) => ({
        slug: n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        name: n,
        color: colors[i % 4],
        items: [] as { id: string; n: number }[]
      }));

    const byName: Record<string, DerivedExam> = {};
    exDef.forEach(e => { byName[e.name] = e; });

    qs.forEach(q => {
      (q.exams || []).forEach(e => {
        let ex = byName[e.name];
        if (!ex) {
          ex = { slug: 'x' + exDef.length, name: e.name, color: 'navy', items: [] };
          exDef.push(ex);
          byName[e.name] = ex;
        }
        ex.items.push({ id: q.id, n: e.nums && e.nums.length ? Math.min(...e.nums) : 999 });
      });
    });

    exDef.forEach(e => {
      e.items.sort((a, b) => a.n - b.n || (byId[a.id]?.num || 0) - (byId[b.id]?.num || 0));
    });

    const bySlug: Record<string, DerivedExam> = {};
    exDef.forEach(e => { bySlug[e.slug] = e; });

    return { exams: exDef, exBySlug: bySlug, exByName: byName };
  }, [qdata, byId]);

  const exSlugOf = useCallback((name: string) => exByName[name]?.slug, [exByName]);

  const sessQs = useCallback((sessId: string) => {
    return (qdata?.questions || [])
      .filter(q => q.session === sessId)
      .sort((a, b) => a.num - b.num);
  }, [qdata]);

  const resolveList = useCallback((rawKey: string): ResolvedList | null => {
    if (!qdata) return null;
    const key = rawKey === 'saved' ? 'marked' : rawKey;
    const qs = qdata.questions || [];
    const curSt = stRef.current;

    if (key.startsWith('session-')) {
      const s = sessById[key.slice(8)];
      if (!s) return null;
      const ids = sessQs(s.id).map(q => q.id);
      return {
        key,
        title: s.title,
        eyebrow: s.eyebrow,
        ids,
        color: s.color,
        session: s,
        limitMs: ids.length * 60 * 1000
      };
    }

    if (exBySlug[key]) {
      const e = exBySlug[key];
      const ids = e.items.map(i => i.id);
      return {
        key,
        title: e.name,
        eyebrow: trApp('examFile', lang),
        ids,
        nums: Object.fromEntries(e.items.map(i => [i.id, i.n])),
        color: e.color,
        exam: e,
        limitMs: ids.length * 60 * 1000
      };
    }

    if (key === 'custom') {
      const customSrc = curSt.custom || (curSt.draft?.key === 'custom' ? {
        title: curSt.draft.title,
        ids: curSt.draft.order,
        limitMs: curSt.draft.limitMs
      } : null);
      if (!customSrc || !Array.isArray(customSrc.ids)) return null;
      return {
        key: 'custom',
        title: customSrc.title || trApp('builderTitle', lang),
        eyebrow: trApp('builderEyebrow', lang),
        ids: customSrc.ids.filter(id => byId[id]),
        color: 'teal',
        custom: true,
        limitMs: customSrc.limitMs || 0
      };
    }

    let ids: string[] = [];
    switch (key) {
      case 'marked':
        ids = qs.filter(q => curSt.m[q.id]).map(q => q.id);
        break;
      case 'wrong':
        ids = qs.filter(q => curSt.a[q.id] && !curSt.a[q.id].ok).map(q => q.id);
        break;
      case 'correct':
        ids = qs.filter(q => curSt.a[q.id] && curSt.a[q.id].ok).map(q => q.id);
        break;
      case 'unanswered':
        ids = qs.filter(q => !curSt.a[q.id]).map(q => q.id);
        break;
      case 'repeated':
        ids = qs
          .filter(q => (q.exams || []).length >= 3)
          .sort((a, b) => b.exams.length - a.exams.length || a.num - b.num)
          .map(q => q.id);
        break;
      case 'all':
        ids = qs.map(q => q.id);
        break;
      default:
        return null;
    }

    const kindMap: Record<string, string> = {
      marked: trApp('kindMarked', lang),
      wrong: trApp('kindWrong', lang),
      unanswered: trApp('kindUnanswered', lang),
      correct: trApp('kindCorrect', lang),
      repeated: trApp('kindRepeated', lang),
      all: trApp('kindAll', lang)
    };

    return {
      key,
      title: kindMap[key] || key,
      eyebrow: trApp('myCollection', lang),
      ids,
      color: key === 'marked' ? 'mustard' : key === 'wrong' ? 'rust' : key === 'correct' ? 'teal' : 'navy',
      custom: true,
      limitMs: ids.length * 60 * 1000
    };
  }, [qdata, sessById, sessQs, exBySlug, lang, byId]);

  // Track last visited study path
  useEffect(() => {
    if (bootStatus !== 'authenticated') return;
    const hasProg = Object.keys(stRef.current.a).length > 0 || Object.keys(stRef.current.m).length > 0;
    if (hasProg && (/^\/(s|list|e|q)\//.test(pathname) || pathname === '/saved')) {
      if (stRef.current.last !== pathname) {
        saveStudyState(prev => ({ ...prev, last: pathname }));
      }
    }
  }, [pathname, bootStatus, saveStudyState]);

  // Question Actions
  const recordRunPacing = useCallback((currentQId?: string | null) => {
    const d = stRef.current.draft;
    if (!d) return;
    const now = Date.now();
    const dt = lastRunTickRef.current ? Math.min(4000, Math.max(0, now - lastRunTickRef.current)) : 0;
    lastRunTickRef.current = now;
    if (dt > 0 && typeof document !== 'undefined' && !document.hidden) {
      const qid = currentQId || activeQId || d.order[0];
      if (qid) {
        saveStudyState(prev => {
          if (!prev.draft) return prev;
          const prevQtime = prev.draft.qtime || {};
          return {
            ...prev,
            draft: {
              ...prev.draft,
              qtime: {
                ...prevQtime,
                [qid]: (prevQtime[qid] || 0) + dt
              }
            }
          };
        });
      }
    }
  }, [activeQId, saveStudyState]);

  const pickOption = useCallback((qId: string, optIdx: number, mode: 'list' | 'run' | 'review') => {
    const q = byId[qId];
    if (!q || optIdx < 0 || optIdx >= q.opts.length) return;
    setActiveQId(qId);

    if (mode === 'list') {
      if (stRef.current.a[qId]) return;
      const ok = optIdx === q.answer;
      setPeekSet(prev => {
        const next = new Set(prev);
        next.delete(qId);
        return next;
      });
      saveStudyState(prev => {
        const nextSk = { ...(prev.sk || {}) };
        if (nextSk[qId]) {
          nextSk[qId] = nextSk[qId].filter(x => x !== optIdx);
          if (!nextSk[qId].length) delete nextSk[qId];
        }
        const prevA = prev.a[qId];
        return {
          ...prev,
          sk: nextSk,
          a: {
            ...prev.a,
            [qId]: { c: optIdx, ok, t: Date.now(), wr: (prevA?.wr || 0) + (ok ? 0 : 1) }
          },
          last: pathname !== '/' ? pathname : prev.last
        };
      });
    } else if (mode === 'run') {
      recordRunPacing(qId);
      saveStudyState(prev => {
        if (!prev.draft) return prev;
        const nextSk = { ...(prev.sk || {}) };
        if (nextSk[qId]) {
          nextSk[qId] = nextSk[qId].filter(x => x !== optIdx);
          if (!nextSk[qId].length) delete nextSk[qId];
        }
        const nextAns = { ...prev.draft.ans };
        if (nextAns[qId] === optIdx) delete nextAns[qId];
        else nextAns[qId] = optIdx;
        return {
          ...prev,
          sk: nextSk,
          draft: { ...prev.draft, ans: nextAns }
        };
      });
    }
  }, [byId, pathname, recordRunPacing, saveStudyState]);

  const toggleStrike = useCallback((qId: string, optIdx: number, mode: 'list' | 'run' | 'review') => {
    const q = byId[qId];
    if (!q || mode === 'review') return;
    if (mode === 'list' && (stRef.current.a[qId] || peekSet.has(qId))) return;
    setActiveQId(qId);

    saveStudyState(prev => {
      const nextSk = { ...(prev.sk || {}) };
      const arr = (nextSk[qId] || []).slice();
      const idx = arr.indexOf(optIdx);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(optIdx);
      if (arr.length) nextSk[qId] = arr;
      else delete nextSk[qId];
      return { ...prev, sk: nextSk };
    });
  }, [byId, peekSet, saveStudyState]);

  const toggleMark = useCallback((qId: string) => {
    if (isGuestMode) {
      showToast(trApp('guestLockToast', lang));
      return;
    }
    if (!byId[qId]) return;
    setActiveQId(qId);

    const wasMarked = !!stRef.current.m[qId];
    saveStudyState(prev => {
      const nextM = { ...prev.m };
      if (nextM[qId]) delete nextM[qId];
      else nextM[qId] = { t: Date.now(), n: '' };
      const hasProg = Object.keys(prev.a).length > 0 || Object.keys(nextM).length > 0;
      return {
        ...prev,
        m: nextM,
        last: !hasProg ? null : (pathname !== '/' ? pathname : prev.last)
      };
    });

    if (wasMarked && (pathname === '/saved' || pathname === '/list/marked')) {
      showToast(trApp('toastRemovedMark', lang));
    }
  }, [byId, isGuestMode, lang, pathname, saveStudyState, showToast]);

  const togglePeek = useCallback((qId: string) => {
    setActiveQId(qId);
    setPeekSet(prev => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  }, []);

  const resetQuestion = useCallback((qId: string) => {
    setActiveQId(qId);
    setPeekSet(prev => {
      const next = new Set(prev);
      next.delete(qId);
      return next;
    });
    saveStudyState(prev => {
      const nextA = { ...prev.a };
      const nextSk = { ...(prev.sk || {}) };
      delete nextA[qId];
      delete nextSk[qId];
      const hasProg = Object.keys(nextA).length > 0 || Object.keys(prev.m).length > 0;
      return {
        ...prev,
        a: nextA,
        sk: nextSk,
        last: hasProg ? prev.last : null
      };
    });
  }, [saveStudyState]);

  const updateNote = useCallback((qId: string, note: string) => {
    if (isGuestMode) {
      showToast(trApp('guestLockToast', lang));
      return;
    }
    saveStudyState(prev => {
      if (!prev.m[qId]) return prev;
      return {
        ...prev,
        m: {
          ...prev.m,
          [qId]: { ...prev.m[qId], n: note }
        }
      };
    });
  }, [isGuestMode, lang, saveStudyState, showToast]);

  const resetSectionList = useCallback((key: string) => {
    const r = resolveList(key);
    if (!r) return;
    if (typeof window !== 'undefined' && !safeConfirm(trApp('confirmResetList', lang))) return;

    setPeekSet(prev => {
      const next = new Set(prev);
      r.ids.forEach(id => next.delete(id));
      return next;
    });
    saveStudyState(prev => {
      const nextA = { ...prev.a };
      const nextSk = { ...(prev.sk || {}) };
      r.ids.forEach(id => {
        delete nextA[id];
        delete nextSk[id];
      });
      const hasProg = Object.keys(nextA).length > 0 || Object.keys(prev.m).length > 0;
      return {
        ...prev,
        a: nextA,
        sk: nextSk,
        last: hasProg ? prev.last : null
      };
    });
    showToast(trApp('toastCleared', lang));
  }, [lang, resolveList, saveStudyState, showToast]);

  const resetAllProgress = useCallback(() => {
    if (typeof window !== 'undefined' && !safeConfirm(trApp('confirmClearProg', lang))) return;
    saveStudyState(prev => {
      const hasProg = Object.keys(prev.m).length > 0;
      return {
        ...prev,
        a: {},
        sk: {},
        att: [],
        draft: null,
        last: hasProg ? prev.last : null
      };
    });
    showToast(trApp('toastCleared', lang));
  }, [lang, saveStudyState, showToast]);

  const resetAllMarks = useCallback(() => {
    if (typeof window !== 'undefined' && !safeConfirm(trApp('confirmClearMarks', lang))) return;
    saveStudyState(prev => {
      const hasProg = Object.keys(prev.a).length > 0;
      return {
        ...prev,
        m: {},
        last: hasProg ? prev.last : null
      };
    });
    showToast(trApp('toastCleared', lang));
  }, [lang, saveStudyState, showToast]);

  const markMistakesFromAttempt = useCallback((attId: number | string) => {
    if (isGuestMode) {
      showToast(trApp('guestLockToast', lang));
      return;
    }
    const at = stRef.current.att.find(a => String(a.id) === String(attId));
    if (!at) return;
    let added = 0;
    saveStudyState(prev => {
      const nextM = { ...prev.m };
      at.order.forEach(qId => {
        if (byId[qId] && at.ans[qId] !== byId[qId].answer && !nextM[qId]) {
          nextM[qId] = { t: Date.now(), n: '' };
          added++;
        }
      });
      return { ...prev, m: nextM };
    });
    showToast(lang === 'fa' ? `${faNum(added, 'fa')} سؤال نشان شد` : `${added} saved`);
  }, [byId, isGuestMode, lang, saveStudyState, showToast]);

  const exportBackup = useCallback(() => {
    if (!course) return;
    const blob = new Blob([
      JSON.stringify({ app: 'qbank', course: course.slug, v: 1, a: st.a, m: st.m, att: st.att }, null, 1)
    ], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${course.slug}-qb-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, [course, st.a, st.m, st.att]);

  const importBackup = useCallback((file: File) => {
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const j = JSON.parse(String(rd.result || '{}'));
        if (j.app !== 'qbank' && j.app !== 'cardioqbdemo') throw new Error('Invalid');
        saveStudyState(prev => {
          const nextA = { ...prev.a };
          const nextM = { ...prev.m };
          const nextAtt = [...prev.att];
          Object.keys(j.a || {}).forEach(k => {
            if (byId[k] && (!nextA[k] || (j.a[k].t || 0) > (nextA[k].t || 0))) {
              nextA[k] = j.a[k];
            }
          });
          Object.keys(j.m || {}).forEach(k => {
            if (byId[k]) {
              nextM[k] = Object.assign({}, j.m[k], nextM[k] || {});
            }
          });
          const have = new Set(nextAtt.map(a => a.id));
          (j.att || []).forEach((a: ExamAttempt) => {
            if (!have.has(a.id)) nextAtt.push(a);
          });
          nextAtt.sort((a, b) => a.id - b.id);
          return { ...prev, a: nextA, m: nextM, att: nextAtt };
        });
        showToast(trApp('toastImported', lang));
      } catch (e) {
        showToast(trApp('toastInvalid', lang));
      }
    };
    rd.readAsText(file);
  }, [byId, lang, saveStudyState, showToast]);

  const startExam = useCallback((key: string, shuffle = false, customLimitMs?: number) => {
    if (isGuestMode) {
      showToast(trApp('guestLockToast', lang));
      return;
    }
    const r = resolveList(key);
    if (!r || !r.ids.length) return;
    const order = r.ids.slice();
    if (shuffle) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    const limitMs = customLimitMs != null ? customLimitMs : (r.limitMs != null ? r.limitMs : order.length * 60 * 1000);
    lastRunTickRef.current = Date.now();
    const draftObj = {
      key,
      title: r.title,
      t0: Date.now(),
      ans: {},
      qtime: {},
      limitMs,
      order,
      nums: r.nums || null
    };
    stRef.current = {
      ...stRef.current,
      draft: draftObj
    };
    saveStudyState(prev => ({
      ...prev,
      draft: draftObj
    }));
    navigate(`/run/${key}`);
  }, [isGuestMode, lang, navigate, resolveList, saveStudyState, showToast]);

  const finishExam = useCallback((force = false) => {
    const d = stRef.current.draft;
    if (!d) return;
    recordRunPacing();
    const left = d.order.length - Object.keys(d.ans).length;
    const msg = lang === 'fa'
      ? `به ${faNum(left, 'fa')} سؤال پاسخ نداده‌اید. آزمون پایان یابد؟`
      : `${left} question(s) unanswered. Finish the exam?`;
    if (!force && left > 0 && typeof window !== 'undefined' && !safeConfirm(msg)) return;

    const atId = Date.now();
    const at: ExamAttempt = {
      id: atId,
      key: d.key,
      title: d.title,
      dur: Date.now() - d.t0,
      ans: d.ans,
      qtime: d.qtime || {},
      order: d.order
    };

    saveStudyState(prev => {
      const nextAtt = [...prev.att, at];
      if (nextAtt.length > 60) nextAtt.shift();
      const nextA = { ...prev.a };
      d.order.forEach(id => {
        const c = d.ans[id];
        if (c == null || !byId[id]) return;
        const prevRec = nextA[id];
        const ok = c === byId[id].answer;
        nextA[id] = { c, ok, t: atId, wr: (prevRec?.wr || 0) + (ok ? 0 : 1) };
      });
      const updated = {
        ...prev,
        att: nextAtt,
        a: nextA,
        draft: null
      };
      stRef.current = updated;
      return updated;
    });

    setTimeout(() => {
      syncProgressToServer(false);
    }, 50);
    navigate(`/r/${atId}`);
  }, [byId, lang, navigate, recordRunPacing, saveStudyState, syncProgressToServer]);

  const launchCustomQuiz = useCallback((mode: 'timed' | 'practice') => {
    if (isGuestMode) {
      showToast(trApp('guestLockToast', lang));
      return;
    }
    if (!qdata) return;
    const curSt = stRef.current;
    const sessSet = new Set(bldr.sess);
    const filterFn = (q: QuestionItem) => {
      switch (bldr.type) {
        case 'left': return !curSt.a[q.id];
        case 'wrong': return !!(curSt.a[q.id] && !curSt.a[q.id].ok);
        case 'marked': return !!curSt.m[q.id];
        case 'wrong_left': return !curSt.a[q.id] || !curSt.a[q.id].ok;
        case 'wrong_marked': return !!(curSt.a[q.id] && !curSt.a[q.id].ok) || !!curSt.m[q.id];
        case 'repeated': return (q.exams || []).length >= 3;
        default: return true;
      }
    };

    let ids = (qdata.questions || [])
      .filter(q => sessSet.has(q.session) && filterFn(q))
      .map(q => q.id);
    if (!ids.length) return;

    if (bldr.shuffle) {
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
    }

    const n = Math.max(1, Math.min(ids.length, Number(bldr.count) || 20));
    ids = ids.slice(0, n);
    const effMin = bldr.timeMode === 'auto' ? n : (bldr.timeMode === 'custom' ? Math.max(1, Number(bldr.customMin) || n) : 0);
    const limitMs = effMin > 0 ? effMin * 60 * 1000 : 0;
    const title = lang === 'fa'
      ? `آزمون سفارشی (${faNum(n, 'fa')} سؤال · ${faNum(bldr.sess.length, 'fa')} جلسه)`
      : `Custom Quiz (${n} Qs · ${bldr.sess.length} sessions)`;

    const customObj = { key: 'custom' as const, title, ids, limitMs };

    if (mode === 'practice') {
      stRef.current = {
        ...stRef.current,
        custom: customObj
      };
      saveStudyState(prev => ({
        ...prev,
        custom: customObj
      }));
      navigate('/list/custom');
    } else {
      lastRunTickRef.current = Date.now();
      const draftObj = {
        key: 'custom',
        title,
        t0: Date.now(),
        ans: {},
        qtime: {},
        limitMs,
        order: ids,
        nums: null
      };
      stRef.current = {
        ...stRef.current,
        custom: customObj,
        draft: draftObj
      };
      saveStudyState(prev => ({
        ...prev,
        custom: customObj,
        draft: draftObj
      }));
      navigate('/run/custom');
    }
  }, [bldr, isGuestMode, lang, navigate, qdata, saveStudyState, showToast]);

  // Global Keyboard Shortcuts for Question Cards (1-4, B, Space, ArrowLeft/ArrowRight)
  useEffect(() => {
    if (bootStatus !== 'authenticated' || typeof document === 'undefined') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const tg = e.target as HTMLElement | null;
      if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
      if (switchModalOpen) return;

      const cards = Array.from(document.querySelectorAll('.q[data-id]')) as HTMLElement[];
      if (!cards.length) return;

      const getTargetCard = (): HTMLElement | null => {
        if (activeQId) {
          const el = document.getElementById('q-' + activeQId);
          if (el) return el;
        }
        for (const c of cards) {
          const rc = c.getBoundingClientRect();
          if (rc.bottom > 90) {
            setActiveQId(c.dataset.id || null);
            return c;
          }
        }
        setActiveQId(cards[0].dataset.id || null);
        return cards[0];
      };

      const keyMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, '۱': 0, '۲': 1, '۳': 2, '۴': 3 };
      let optIdx = keyMap[e.key];
      if (optIdx === undefined && /^Digit[1-4]$/.test(e.code)) optIdx = Number(e.code.slice(5)) - 1;
      if (optIdx === undefined && /^Numpad[1-4]$/.test(e.code)) optIdx = Number(e.code.slice(6)) - 1;
      if (optIdx !== undefined) {
        const card = getTargetCard();
        if (card && card.dataset.id) {
          e.preventDefault();
          const mode = (card.dataset.mode || 'list') as 'list' | 'run' | 'review';
          pickOption(card.dataset.id, optIdx, mode);
        }
        return;
      }

      if (e.code === 'KeyB' || e.key === 'b' || e.key === 'B' || e.key === 'ذ') {
        const card = getTargetCard();
        if (card && card.dataset.id) {
          e.preventDefault();
          toggleMark(card.dataset.id);
        }
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        const card = getTargetCard();
        if (card && card.dataset.id && card.dataset.mode === 'list') {
          e.preventDefault();
          const id = card.dataset.id;
          const revealed = !!stRef.current.a[id] || peekSet.has(id);
          if (!revealed) {
            togglePeek(id);
          } else {
            resetQuestion(id);
          }
        }
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const isRtl = pageDir === 'rtl';
        const isNext = isRtl ? e.key === 'ArrowLeft' : e.key === 'ArrowRight';

        if (/^\/q\//.test(pathname)) {
          const link = document.getElementById(isNext ? 'single-next' : 'single-prev') as HTMLAnchorElement | null;
          if (link && link.getAttribute('href')) {
            e.preventDefault();
            navigate(link.getAttribute('href')!);
          }
          return;
        }

        const cur = getTargetCard();
        const idx = cur ? cards.indexOf(cur) : 0;
        const nextIdx = isNext ? Math.min(cards.length - 1, idx + 1) : Math.max(0, idx - 1);
        const target = cards[nextIdx];
        if (target && target.dataset.id) {
          e.preventDefault();
          setActiveQId(target.dataset.id);
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeQId, bootStatus, navigate, pageDir, pathname, peekSet, pickOption, resetQuestion, switchModalOpen, toggleMark, togglePeek]);

  const loginPreviewDemoOneClick = useCallback(async () => {
    if (typeof window === 'undefined') return;
    sessionStorage.removeItem('qb_preview_logged_out');
    const firstSlug =
      (Array.isArray(availableCourses) &&
        availableCourses.length > 0 &&
        (typeof availableCourses[0] === 'string'
          ? availableCourses[0]
          : availableCourses[0]?.slug)) ||
      'pulmonology-tehran-fa';
    const previewToken = `preview_tok_${firstSlug}`;
    localStorage.removeItem('qb_is_guest');
    localStorage.setItem('qb_auth_token', previewToken);
    localStorage.setItem('qb_active_course', firstSlug);
    await bootCourseSession();
  }, [availableCourses, bootCourseSession]);

  const value: QnQContextValue = {
    bootStatus,
    authMode,
    setAuthMode,
    pendingSession,
    setPendingSession,
    availableCourses,
    setAvailableCourses,
    loginError,
    setLoginError,
    broadcastMsg,
    setBroadcastMsg,
    loginBannerMsg,
    watermarkText,
    bootCourseSession,
    logout,
    switchModalOpen,
    setSwitchModalOpen,
    activePath,
    navigate,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    isPreviewDemo,
    demoAdminPath,
    loginPreviewDemoOneClick,
    lang,
    pageDir,
    qDir,
    prefs,
    setLang,
    setPageDir,
    setQDir,
    updatePrefs,
    toggleTheme,
    qdata,
    course,
    byId,
    sessById,
    exams,
    exBySlug,
    exByName,
    exSlugOf,
    sessQs,
    resolveList,
    isGuestMode,
    st,
    peekSet,
    activeQId,
    setActiveQId,
    syncStatus,
    syncProgressToServer,
    pickOption,
    toggleStrike,
    toggleMark,
    togglePeek,
    resetQuestion,
    updateNote,
    resetSectionList,
    resetAllProgress,
    resetAllMarks,
    markMistakesFromAttempt,
    exportBackup,
    importBackup,
    startExam,
    finishExam,
    recordRunPacing,
    bldr,
    setBldr,
    launchCustomQuiz,
    savedCfg,
    setSavedCfg,
    toastMsg,
    showToast
  };

  return <QnQContext.Provider value={value}>{children}</QnQContext.Provider>;
}

export function useQnQ() {
  const ctx = useContext(QnQContext);
  if (!ctx) throw new Error('useQnQ must be used within QnQProvider');
  return ctx;
}
