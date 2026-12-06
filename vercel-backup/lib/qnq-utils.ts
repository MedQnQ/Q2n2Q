import { AnswerRecord, ExamAttempt, LangCode, ParsedCourseSlug, QuestionItem } from './types';
import { FA_DIGITS, faNum, trApp, trAuth } from './i18n';

export const PREF_KEY = 'qb_global_prefs:v1';
export const LANG_KEY = 'qb_ui_lang';
export const LANG_COURSE_KEY = 'qb_ui_lang_course';
export const PDIR_KEY = 'qb_page_dir';
export const QDIR_KEY = 'qb_q_dir';
export const QDIR_COURSE_KEY = 'qb_q_dir_course';

export function normalizePasswordInput(pw: string | undefined | null): string {
  return String(pw || '')
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[۰-۹]/g, d => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function normalizeDigitsOnly(val: string | undefined | null): string {
  return String(val || '')
    .replace(/[۰-۹]/g, d => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D+/g, '');
}

export function getPwChecks(pw: string | undefined | null) {
  const s = normalizePasswordInput(pw);
  return {
    len: s.length >= 8,
    upper: /[A-Z]/.test(s),
    lower: /[a-z]/.test(s),
    sym: /[^A-Za-z0-9\s]/.test(s)
  };
}

export function validatePasswordClient(pw: string | undefined | null, lang: LangCode = 'en'): string | null {
  const s = normalizePasswordInput(pw);
  const c = getPwChecks(s);
  const missing: string[] = [];
  if (!c.len) missing.push(trAuth('pwRuleLen', lang));
  if (!c.upper) missing.push(trAuth('pwRuleUpper', lang));
  if (!c.lower) missing.push(trAuth('pwRuleLower', lang));
  if (!c.sym) missing.push(trAuth('pwRuleSym', lang));
  if (missing.length) {
    return trAuth('pwMissingPrefix', lang) + missing.join(lang === 'fa' ? '، ' : ', ') + '.';
  }
  return null;
}

export function parseCourseSlug(input: any): ParsedCourseSlug {
  const rawSlug = typeof input === 'string'
    ? input
    : (input && typeof input === 'object' ? (input.slug || input.course || '') : '');
  const slug = String(rawSlug || '').trim().toLowerCase();
  const parts = slug.split('_').filter(Boolean);
  let langCode = 'en';
  let uniCode = 'GEN';
  let courseParts = parts;

  if (parts.length >= 3) {
    langCode = parts[parts.length - 1];
    uniCode = parts[parts.length - 2].toUpperCase();
    courseParts = parts.slice(0, parts.length - 2);
  } else if (parts.length === 2) {
    if (['fa', 'en'].includes(parts[1])) {
      langCode = parts[1];
      courseParts = [parts[0]];
    } else {
      uniCode = parts[1].toUpperCase();
      courseParts = [parts[0]];
    }
  }

  const rawCourse = courseParts.join(' ').replace(/-/g, ' ');
  const courseLabel = rawCourse ? (rawCourse.charAt(0).toUpperCase() + rawCourse.slice(1)) : (slug || 'Course');
  const langLabel = langCode === 'fa' ? 'فارسی' : (langCode === 'en' ? 'English' : langCode.toUpperCase());
  const prettyTitle = uniCode ? `${courseLabel} (${uniCode})` : courseLabel;

  return {
    slug,
    courseKey: courseParts.join('_') || slug,
    courseLabel,
    course: courseLabel,
    uniCode,
    uni: uniCode,
    langCode,
    lang: langCode,
    langLabel,
    prettyTitle: prettyTitle || slug
  };
}

export function getDeviceId(): string {
  if (typeof window === 'undefined') return 'server_dev_id';
  let rand = localStorage.getItem('qb_dev_id');
  if (!rand) {
    rand = 'd_' + Math.random().toString(36).substring(2) + '_' + Date.now().toString(36);
    localStorage.setItem('qb_dev_id', rand);
  }
  const hw = [
    navigator.platform || '',
    screen.width + 'x' + screen.height,
    screen.colorDepth || '',
    navigator.hardwareConcurrency || '',
    Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  ].join('|');
  return rand + '__' + btoa(unescape(encodeURIComponent(hw))).slice(0, 24);
}

export function stripHtml(h: string | undefined | null): string {
  return String(h || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function escHtml(s: any): string {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c] || c));
}

export function pct(n: number, total: number): number {
  return total ? Math.round((100 * n) / total) : 0;
}

export function statsFor(ids: string[], answers: Record<string, AnswerRecord>) {
  let ok = 0;
  let no = 0;
  ids.forEach(id => {
    const a = answers[id];
    if (a) {
      if (a.ok) ok++;
      else no++;
    }
  });
  return {
    total: ids.length,
    ok,
    no,
    left: ids.length - ok - no,
    done: ok + no
  };
}

export function scoreOf(at: ExamAttempt, byId: Record<string, QuestionItem>) {
  let ok = 0;
  let no = 0;
  let blank = 0;
  at.order.forEach(id => {
    const c = at.ans[id];
    if (c == null) blank++;
    else if (byId[id] && c === byId[id].answer) ok++;
    else no++;
  });
  const tot = at.order.length;
  return { ok, no, blank, tot, total: tot, pct: pct(ok, tot) };
}

export function mmss(ms: number, lang: LangCode = 'en'): string {
  const s = Math.max(0, Math.floor((ms || 0) / 1000));
  const formatted = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  return faNum(formatted, lang);
}

export function fmtDur(ms: number, lang: LangCode = 'en'): string {
  return mmss(ms, lang);
}

export function fmtSec(sec: number, lang: LangCode = 'en'): string {
  return fmtPace((sec || 0) * 1000, lang);
}

export function fmtPace(ms: number, lang: LangCode = 'en'): string {
  const sec = Math.max(1, Math.round((ms || 0) / 1000));
  if (sec < 60) return faNum(sec, lang) + trApp('secUnit', lang);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return faNum(m, lang) + ':' + faNum(String(s).padStart(2, '0'), lang);
}

export function normSearchText(s: string): string {
  return String(s || '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ۀ/g, 'ه')
    .replace(/‌/g, ' ')
    .replace(/[۰-۹]/g, d => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .toLowerCase();
}

export function safeConfirm(msg: string): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const t0 = performance.now();
    const ok = window.confirm(msg);
    if (!ok && performance.now() - t0 < 15) {
      // Sandboxed iframe suppressed native confirm() dialog immediately
      return true;
    }
    return ok;
  } catch (e) {
    return true;
  }
}

