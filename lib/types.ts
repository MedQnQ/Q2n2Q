export type LangCode = 'en' | 'fa';
export type DirCode = 'ltr' | 'rtl';
export type ThemeMode = 'auto' | 'light' | 'dark';

export interface SessionItem {
  id: string;
  eyebrow: string;
  title: string;
  color: string;
  blurb?: string;
}

export interface QuestionExamRef {
  name: string;
  nums: number[];
}

export interface QuestionItem {
  id: string;
  num: number;
  session: string;
  text: string;
  opts: string[];
  labels: string[];
  answer: number;
  explain: string;
  lesson?: string;
  steps?: string;
  flag?: string;
  traps: string[];
  exams: QuestionExamRef[];
  xrefs?: string[];
  dupOf?: string;
  dupNote?: string;
  full?: boolean;
}

export interface QData {
  title: string;
  isGuestPreview?: boolean;
  totalFullQuestions?: number;
  sessions: SessionItem[];
  questions: QuestionItem[];
}

export interface RegisteredDeviceInfo {
  deviceId: string;
  deviceLabel?: string;
  ip?: string;
  lastSeen?: string;
}

export interface CourseInfo {
  slug: string;
  title: string;
  name: string;
  langCode: string;
  username: string;
  fullName: string;
  major: string;
  term: string;
  referralCode: string;
  myReferralCode: string;
  referredCount: number;
  registeredDevice: RegisteredDeviceInfo | null;
  savedProgress: Partial<StudyState> | null;
  progressUpdatedAt: string | null;
  allCoursesSummary: any | null;
  allowedCourses: (string | { slug: string; title?: string })[];
  isGuest: boolean;
  totalFullQuestions: number;
}

export interface AnswerRecord {
  c: number;
  ok: boolean;
  t: number;
  wr: number;
}

export interface MarkedRecord {
  t: number;
  n: string;
}

export interface ExamAttempt {
  id: number;
  key: string;
  title: string;
  dur: number;
  ans: Record<string, number>;
  qtime?: Record<string, number>;
  order: string[];
  sec?: number;
}

export interface ExamDraft {
  key: string;
  title: string;
  t0: number;
  ans: Record<string, number>;
  qtime: Record<string, number>;
  limitMs: number;
  order: string[];
  nums?: Record<string, number> | null;
}

export interface CustomQuizDef {
  key: 'custom';
  title: string;
  ids: string[];
  limitMs: number;
}

export interface GlobalPrefs {
  theme: ThemeMode;
  fs: number;
  open: boolean;
}

export interface StudyState {
  a: Record<string, AnswerRecord>;
  m: Record<string, MarkedRecord>;
  sk: Record<string, number[]>;
  att: ExamAttempt[];
  draft: ExamDraft | null;
  custom: CustomQuizDef | null;
  last: string | null;
  set: GlobalPrefs;
}

export interface ParsedCourseSlug {
  slug: string;
  courseKey: string;
  courseLabel: string;
  course: string;
  uniCode: string;
  uni: string;
  langCode: string;
  lang: string;
  langLabel: string;
  prettyTitle: string;
}

export interface PendingSession {
  isGuest: boolean;
  preAuthToken?: string;
  username?: string;
  fullName?: string;
  allowedCourses: (string | { slug: string; title?: string })[];
  defaultCourse?: string | null;
}
