'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQnQ } from '@/lib/qnq-context';
import { faNum, trApp } from '@/lib/i18n';
import { parseCourseSlug } from '@/lib/qnq-utils';
import { Icon } from '@/components/ui/Icons';
import { FooterNote } from './QuestionCard';

interface SessionAnalyticItem {
  id: string;
  courseSlug: string;
  courseLabel: string;
  title: string;
  eyebrow: string;
  color: string;
  total: number;
  ans: number;
  ok: number;
  wr: number;
  left: number;
  comp: number;
  acc: number | null;
  netAcc: number | null;
  repCount: number;
  repWrong: number;
}

interface AttemptAnalyticItem {
  id: number;
  courseSlug: string;
  courseLabel: string;
  title: string;
  key: string;
  total: number;
  ok: number;
  wr: number;
  blank: number;
  pct: number;
  netPct: number;
  durMs: number;
  paceSec: number | null;
}

interface CourseAnalyticBundle {
  slug: string;
  title: string;
  shortName: string;
  isCurrent: boolean;
  totalQ: number;
  answered: number;
  correct: number;
  wrong: number;
  unanswered: number;
  saved: number;
  notes: number;
  wrongMarked: number;
  examsCount: number;
  completionPct: number;
  accuracyPct: number | null;
  netScorePct: number | null;
  penaltyLossPts: number;
  repTotal: number;
  repAnswered: number;
  repOk: number;
  repWrong: number;
  repUnseen: number;
  repPct: number | null;
  repAttemptedPct: number | null;
  avgExamScore: number | null;
  avgExamNetScore: number | null;
  minExamScore: number | null;
  maxExamScore: number | null;
  avgPaceSec: number | null;
  sessionsCompleted: number;
  sessionsMastered: number;
  sessions: SessionAnalyticItem[];
  attempts: AttemptAnalyticItem[];
}

export function AnalyticsView() {
  const {
    qdata,
    course,
    lang,
    st,
    byId,
    isGuestMode,
    availableCourses,
    setAvailableCourses,
    setSwitchModalOpen
  } = useQnQ();

  const [profData, setProfData] = useState<any>(null);
  const [selectedScope, setSelectedScope] = useState<string>('__ALL__');
  const [courseSearch, setCourseSearch] = useState<string>('');
  const [courseSearchFocused, setCourseSearchFocused] = useState<boolean>(false);
  const [sessionFilter, setSessionFilter] = useState<'all' | 'weak' | 'strong'>('all');
  const [sessionPage, setSessionPage] = useState<number>(0);

  useEffect(() => {
    if (course?.slug && selectedScope === '__INIT__') {
      setSelectedScope(course.slug);
    }
  }, [course?.slug, selectedScope]);

  const loadAnalyticsFromServer = useCallback(async () => {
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
        setProfData(data);
        if (Array.isArray(data.allowedCourses)) {
          localStorage.setItem('qb_allowed_courses', JSON.stringify(data.allowedCourses));
          setAvailableCourses(data.allowedCourses);
        }
      }
    } catch (e) {}
  }, [isGuestMode, setAvailableCourses]);

  useEffect(() => {
    loadAnalyticsFromServer();
  }, [loadAnalyticsFromServer]);

  // Resolve all enrolled course slugs
  const allowedSlugs = useMemo(() => {
    const list: string[] = [];
    const addSlug = (raw: any) => {
      const s = typeof raw === 'string' ? raw : raw?.slug || '';
      if (s && !list.includes(s)) list.push(s);
    };
    if (profData && Array.isArray(profData.allowedCourses)) {
      profData.allowedCourses.forEach(addSlug);
    }
    if (Array.isArray(availableCourses)) {
      availableCourses.forEach(addSlug);
    }
    const serverAll = profData?.allCoursesSummary || course?.allCoursesSummary;
    if (serverAll && Array.isArray(serverAll.byCourse)) {
      serverAll.byCourse.forEach((c: any) => addSlug(c?.course));
    }
    if (course?.slug) addSlug(course.slug);
    return list;
  }, [profData, availableCourses, course]);

  // Build per-course analytics bundles merging live state, local cache, and server summary
  const courseBundles = useMemo<CourseAnalyticBundle[]>(() => {
    const serverAll = profData?.allCoursesSummary || course?.allCoursesSummary || null;
    const serverByCourse: Record<string, any> = {};
    if (serverAll && Array.isArray(serverAll.byCourse)) {
      serverAll.byCourse.forEach((c: any) => {
        if (c && c.course) serverByCourse[c.course] = c;
      });
    }

    return allowedSlugs.map(slug => {
      const parsed = parseCourseSlug(slug);
      const isCurrent = Boolean(course && slug === course.slug);
      const srv = serverByCourse[slug] || null;

      if (isCurrent && qdata) {
        const qs = qdata.questions || [];
        const rawSessions = qdata.sessions || [];
        let answered = 0;
        let correct = 0;
        let wrong = 0;
        let repTotal = 0;
        let repAnswered = 0;
        let repOk = 0;
        let repWrong = 0;
        let wrongMarked = 0;

        qs.forEach(q => {
          const isRep = Array.isArray(q.exams) && q.exams.length >= 3;
          if (isRep) repTotal++;
          const a = st.a[q.id];
          if (a) {
            answered++;
            if (isRep) repAnswered++;
            if (a.ok) {
              correct++;
              if (isRep) repOk++;
            } else {
              wrong++;
              if (isRep) repWrong++;
              if (st.m[q.id]) wrongMarked++;
            }
          }
        });

        const totalQ = qs.length;
        const saved = Object.keys(st.m).length;
        const notes = Object.keys(st.m).filter(
          k => byId[k] && st.m[k] && st.m[k].n && st.m[k].n.trim()
        ).length;

        const sessions: SessionAnalyticItem[] = rawSessions.map(s => {
          const sQs = qs.filter(q => q.session === s.id);
          let ans = 0;
          let ok = 0;
          let wr = 0;
          let repCount = 0;
          let sRepWrong = 0;
          sQs.forEach(q => {
            const isRep = Array.isArray(q.exams) && q.exams.length >= 3;
            if (isRep) repCount++;
            const a = st.a[q.id];
            if (a) {
              ans++;
              if (a.ok) ok++;
              else {
                wr++;
                if (isRep) sRepWrong++;
              }
            }
          });
          const comp = sQs.length ? Math.round((ans / sQs.length) * 100) : 0;
          const acc = ans ? Math.round((ok / ans) * 100) : null;
          const netAcc = ans ? Math.max(-33, Math.round(((ok - wr / 3) / ans) * 100)) : null;
          return {
            id: s.id,
            courseSlug: slug,
            courseLabel: parsed.courseLabel,
            title: s.title,
            eyebrow: s.eyebrow,
            color: s.color || 'teal',
            total: sQs.length,
            ans,
            ok,
            wr,
            left: Math.max(0, sQs.length - ans),
            comp,
            acc,
            netAcc,
            repCount,
            repWrong: sRepWrong
          };
        });

        const attempts: AttemptAnalyticItem[] = st.att.map(at => {
          const tot = at.order.length || 1;
          let ok = 0;
          let wr = 0;
          let blank = 0;
          at.order.forEach(qid => {
            const ch = at.ans[qid];
            if (ch === undefined || ch === null) blank++;
            else if (byId[qid] && ch === byId[qid].answer) ok++;
            else wr++;
          });
          const pct = Math.round((ok / tot) * 100);
          const netPct = Math.max(-33, Math.round(((ok - wr / 3) / tot) * 100));
          const durMs = at.dur || (at.sec ? at.sec * 1000 : 0) || 0;
          const paceSec = durMs && tot ? Math.round(durMs / tot / 1000) : null;
          return {
            id: at.id,
            courseSlug: slug,
            courseLabel: parsed.courseLabel,
            title: at.title || at.key,
            key: at.key,
            total: tot,
            ok,
            wr,
            blank,
            pct,
            netPct,
            durMs,
            paceSec
          };
        });

        let totalExamScore = 0;
        let totalExamNet = 0;
        let minExam: number | null = null;
        let maxExam: number | null = null;
        let totalPacedMs = 0;
        let totalPacedQ = 0;
        attempts.forEach(at => {
          totalExamScore += at.pct;
          totalExamNet += at.netPct;
          if (minExam === null || at.pct < minExam) minExam = at.pct;
          if (maxExam === null || at.pct > maxExam) maxExam = at.pct;
          if (at.durMs && at.total) {
            totalPacedMs += at.durMs;
            totalPacedQ += at.total;
          }
        });

        const completionPct = totalQ ? Math.round((answered / totalQ) * 100) : 0;
        const accuracyPct = answered ? Math.round((correct / answered) * 100) : null;
        const netScorePct = answered
          ? Math.max(-33, Math.round(((correct - wrong / 3) / answered) * 100))
          : null;
        const penaltyLossPts =
          accuracyPct !== null && netScorePct !== null ? Math.max(0, accuracyPct - netScorePct) : 0;
        const repPct = repTotal > 0 ? Math.round((repOk / repTotal) * 100) : null;
        const repAttemptedPct = repAnswered > 0 ? Math.round((repOk / repAnswered) * 100) : null;
        const avgExamScore = attempts.length ? Math.round(totalExamScore / attempts.length) : null;
        const avgExamNetScore = attempts.length ? Math.round(totalExamNet / attempts.length) : null;
        const avgPaceSec = totalPacedQ ? Math.round(totalPacedMs / totalPacedQ / 1000) : null;
        const sessionsCompleted = sessions.filter(s => s.total > 0 && s.ans >= s.total).length;
        const sessionsMastered = sessions.filter(s => s.acc !== null && s.acc >= 70 && s.ans > 0).length;

        return {
          slug,
          title: parsed.prettyTitle,
          shortName: parsed.courseLabel,
          isCurrent: true,
          totalQ,
          answered,
          correct,
          wrong,
          unanswered: Math.max(0, totalQ - answered),
          saved,
          notes,
          wrongMarked,
          examsCount: attempts.length,
          completionPct,
          accuracyPct,
          netScorePct,
          penaltyLossPts,
          repTotal,
          repAnswered,
          repOk,
          repWrong,
          repUnseen: Math.max(0, repTotal - repAnswered),
          repPct,
          repAttemptedPct,
          avgExamScore,
          avgExamNetScore,
          minExamScore: minExam,
          maxExamScore: maxExam,
          avgPaceSec,
          sessionsCompleted,
          sessionsMastered,
          sessions,
          attempts
        };
      }

      // Non-active course: merge localStorage state + sessionStorage qdata cache + server summary
      let locSt: any = null;
      let cachedQdata: any = null;
      if (typeof window !== 'undefined') {
        try {
          locSt = JSON.parse(localStorage.getItem(`qb_state_${slug}:v1`) || 'null');
        } catch (e) {}
        try {
          const rawCache = JSON.parse(
            sessionStorage.getItem(`qb_qdata_cache_${slug.toLowerCase()}`) || 'null'
          );
          if (rawCache && rawCache.qdata) cachedQdata = rawCache.qdata;
        } catch (e) {}
      }

      let totalQ = srv?.totalQuestions || cachedQdata?.questions?.length || 0;
      let answered = srv?.answered || 0;
      let correct = srv?.correct || 0;
      let wrong = srv?.wrong || 0;
      let saved = srv?.saved || 0;
      let notes = srv?.notes || 0;
      let repTotal = srv?.repTotal || 0;
      let repOk = srv?.repOk || 0;
      let repAnswered = srv?.repAnswered || repOk;
      let repWrong = Math.max(0, repAnswered - repOk);
      let wrongMarked = 0;

      if (locSt && locSt.a && Object.keys(locSt.a).length >= answered) {
        const aKeys = Object.keys(locSt.a);
        let cOk = 0;
        let cWr = 0;
        let wMarked = 0;
        aKeys.forEach(k => {
          if (locSt.a[k]?.ok) cOk++;
          else {
            cWr++;
            if (locSt.m && locSt.m[k]) wMarked++;
          }
        });
        answered = aKeys.length;
        correct = cOk;
        wrong = cWr;
        wrongMarked = wMarked;
        const mKeys = Object.keys(locSt.m || {});
        saved = mKeys.length;
        notes = mKeys.filter(k => locSt.m[k]?.n && String(locSt.m[k].n).trim()).length;
      }
      if (totalQ < answered) totalQ = Math.max(answered, 40);

      let sessions: SessionAnalyticItem[] = [];
      if (Array.isArray(srv?.sessions) && srv.sessions.length > 0) {
        sessions = srv.sessions.map((s: any) => {
          const tot = Number(s.total || 0);
          const ans = Number(s.ans || 0);
          const ok = Number(s.ok || 0);
          const wr = Number(s.wr || 0);
          const acc = s.acc !== null && s.acc !== undefined ? Number(s.acc) : null;
          const netAcc = ans > 0 ? Math.max(-33, Math.round(((ok - wr / 3) / ans) * 100)) : null;
          return {
            id: s.id,
            courseSlug: slug,
            courseLabel: parsed.courseLabel,
            title: s.title,
            eyebrow: s.eyebrow || s.id,
            color: s.color || 'teal',
            total: tot,
            ans,
            ok,
            wr,
            left: Math.max(0, tot - ans),
            comp: Number(s.comp || 0),
            acc,
            netAcc,
            repCount: Number(s.repCount || 0),
            repWrong: Number(s.repWrong || 0)
          };
        });
      } else if (cachedQdata && Array.isArray(cachedQdata.sessions)) {
        const cQs = cachedQdata.questions || [];
        const ansMap = locSt?.a || {};
        sessions = cachedQdata.sessions.map((s: any) => {
          const sQs = cQs.filter((q: any) => q.session === s.id);
          let ans = 0;
          let ok = 0;
          let wr = 0;
          let repCount = 0;
          let sRepWr = 0;
          sQs.forEach((q: any) => {
            const isRep = Array.isArray(q.exams) && q.exams.length >= 3;
            if (isRep) repCount++;
            const a = ansMap[q.id];
            if (a) {
              ans++;
              if (a.ok) ok++;
              else {
                wr++;
                if (isRep) sRepWr++;
              }
            }
          });
          return {
            id: s.id,
            courseSlug: slug,
            courseLabel: parsed.courseLabel,
            title: s.title,
            eyebrow: s.eyebrow || s.id,
            color: s.color || 'teal',
            total: sQs.length,
            ans,
            ok,
            wr,
            left: Math.max(0, sQs.length - ans),
            comp: sQs.length ? Math.round((ans / sQs.length) * 100) : 0,
            acc: ans ? Math.round((ok / ans) * 100) : null,
            netAcc: ans ? Math.max(-33, Math.round(((ok - wr / 3) / ans) * 100)) : null,
            repCount,
            repWrong: sRepWr
          };
        });
      }

      let attempts: AttemptAnalyticItem[] = [];
      if (Array.isArray(srv?.attempts) && srv.attempts.length > 0) {
        attempts = srv.attempts.map((at: any) => ({
          id: Number(at.id || Date.now()),
          courseSlug: slug,
          courseLabel: parsed.courseLabel,
          title: at.title || at.key || 'Exam',
          key: at.key || '',
          total: Number(at.total || 1),
          ok: Number(at.ok || 0),
          wr: Number(at.wr || 0),
          blank: Number(at.blank || 0),
          pct: Number(at.pct || 0),
          netPct: Number(at.netPct ?? at.pct ?? 0),
          durMs: Number(at.durMs || 0),
          paceSec: at.paceSec !== null && at.paceSec !== undefined ? Number(at.paceSec) : null
        }));
      }

      const examsCount = Math.max(attempts.length, Number(srv?.examsCount || 0));
      let totalExamScore = 0;
      let totalExamNet = 0;
      let minExam: number | null = null;
      let maxExam: number | null = null;
      let totalPacedMs = 0;
      let totalPacedQ = 0;
      attempts.forEach(at => {
        totalExamScore += at.pct;
        totalExamNet += at.netPct;
        if (minExam === null || at.pct < minExam) minExam = at.pct;
        if (maxExam === null || at.pct > maxExam) maxExam = at.pct;
        if (at.durMs && at.total) {
          totalPacedMs += at.durMs;
          totalPacedQ += at.total;
        }
      });

      const completionPct = totalQ ? Math.round((answered / totalQ) * 100) : 0;
      const accuracyPct = answered ? Math.round((correct / answered) * 100) : null;
      const netScorePct = answered
        ? Math.max(-33, Math.round(((correct - wrong / 3) / answered) * 100))
        : null;
      const penaltyLossPts =
        accuracyPct !== null && netScorePct !== null ? Math.max(0, accuracyPct - netScorePct) : 0;
      const repPct = repTotal > 0 ? Math.round((repOk / repTotal) * 100) : null;
      const repAttemptedPct = repAnswered > 0 ? Math.round((repOk / repAnswered) * 100) : null;
      const avgExamScore = attempts.length ? Math.round(totalExamScore / attempts.length) : null;
      const avgExamNetScore = attempts.length ? Math.round(totalExamNet / attempts.length) : null;
      const avgPaceSec = totalPacedQ ? Math.round(totalPacedMs / totalPacedQ / 1000) : null;
      const sessionsCompleted = sessions.filter(s => s.total > 0 && s.ans >= s.total).length;
      const sessionsMastered = sessions.filter(s => s.acc !== null && s.acc >= 70 && s.ans > 0).length;

      return {
        slug,
        title: parsed.prettyTitle,
        shortName: parsed.courseLabel,
        isCurrent: false,
        totalQ,
        answered,
        correct,
        wrong,
        unanswered: Math.max(0, totalQ - answered),
        saved,
        notes,
        wrongMarked,
        examsCount,
        completionPct,
        accuracyPct,
        netScorePct,
        penaltyLossPts,
        repTotal,
        repAnswered,
        repOk,
        repWrong,
        repUnseen: Math.max(0, repTotal - repAnswered),
        repPct,
        repAttemptedPct,
        avgExamScore,
        avgExamNetScore,
        minExamScore: minExam,
        maxExamScore: maxExam,
        avgPaceSec,
        sessionsCompleted,
        sessionsMastered,
        sessions,
        attempts
      };
    });
  }, [allowedSlugs, profData, course, qdata, st, byId]);

  // Compute active scope bundle (either __ALL__ aggregated or the chosen single course)
  const activeBundle = useMemo<CourseAnalyticBundle>(() => {
    if (selectedScope !== '__ALL__') {
      const found = courseBundles.find(b => b.slug === selectedScope);
      if (found) return found;
    }

    let totalQ = 0;
    let answered = 0;
    let correct = 0;
    let wrong = 0;
    let saved = 0;
    let notes = 0;
    let wrongMarked = 0;
    let examsCount = 0;
    let repTotal = 0;
    let repAnswered = 0;
    let repOk = 0;
    let repWrong = 0;
    let sessionsCompleted = 0;
    let sessionsMastered = 0;
    const allSessions: SessionAnalyticItem[] = [];
    const allAttempts: AttemptAnalyticItem[] = [];

    courseBundles.forEach(b => {
      totalQ += b.totalQ;
      answered += b.answered;
      correct += b.correct;
      wrong += b.wrong;
      saved += b.saved;
      notes += b.notes;
      wrongMarked += b.wrongMarked;
      examsCount += b.examsCount;
      repTotal += b.repTotal;
      repAnswered += b.repAnswered;
      repOk += b.repOk;
      repWrong += b.repWrong;
      sessionsCompleted += b.sessionsCompleted;
      sessionsMastered += b.sessionsMastered;
      b.sessions.forEach(s => allSessions.push(s));
      b.attempts.forEach(a => allAttempts.push(a));
    });

    allAttempts.sort((a, b) => a.id - b.id);

    let totalExamScore = 0;
    let totalExamNet = 0;
    let minExam: number | null = null;
    let maxExam: number | null = null;
    let totalPacedMs = 0;
    let totalPacedQ = 0;
    allAttempts.forEach(at => {
      totalExamScore += at.pct;
      totalExamNet += at.netPct;
      if (minExam === null || at.pct < minExam) minExam = at.pct;
      if (maxExam === null || at.pct > maxExam) maxExam = at.pct;
      if (at.durMs && at.total) {
        totalPacedMs += at.durMs;
        totalPacedQ += at.total;
      }
    });

    const completionPct = totalQ ? Math.round((answered / totalQ) * 100) : 0;
    const accuracyPct = answered ? Math.round((correct / answered) * 100) : null;
    const netScorePct = answered
      ? Math.max(-33, Math.round(((correct - wrong / 3) / answered) * 100))
      : null;
    const penaltyLossPts =
      accuracyPct !== null && netScorePct !== null ? Math.max(0, accuracyPct - netScorePct) : 0;
    const repPct = repTotal > 0 ? Math.round((repOk / repTotal) * 100) : null;
    const repAttemptedPct = repAnswered > 0 ? Math.round((repOk / repAnswered) * 100) : null;
    const avgExamScore = allAttempts.length
      ? Math.round(totalExamScore / allAttempts.length)
      : null;
    const avgExamNetScore = allAttempts.length
      ? Math.round(totalExamNet / allAttempts.length)
      : null;
    const avgPaceSec = totalPacedQ ? Math.round(totalPacedMs / totalPacedQ / 1000) : null;

    return {
      slug: '__ALL__',
      title: lang === 'fa' ? 'همه دروس فعال اکانت (تحلیل کل)' : 'All Enrolled Courses (Overall)',
      shortName: lang === 'fa' ? 'کل دروس' : 'All Courses',
      isCurrent: false,
      totalQ,
      answered,
      correct,
      wrong,
      unanswered: Math.max(0, totalQ - answered),
      saved,
      notes,
      wrongMarked,
      examsCount,
      completionPct,
      accuracyPct,
      netScorePct,
      penaltyLossPts,
      repTotal,
      repAnswered,
      repOk,
      repWrong,
      repUnseen: Math.max(0, repTotal - repAnswered),
      repPct,
      repAttemptedPct,
      avgExamScore,
      avgExamNetScore,
      minExamScore: minExam,
      maxExamScore: maxExam,
      avgPaceSec,
      sessionsCompleted,
      sessionsMastered,
      sessions: allSessions,
      attempts: allAttempts
    };
  }, [selectedScope, courseBundles, lang]);

  // Filtered courses based on search input
  const filteredCourseBundles = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return courseBundles;
    return courseBundles.filter(
      b =>
        b.title.toLowerCase().includes(q) ||
        b.shortName.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q)
    );
  }, [courseBundles, courseSearch]);

  // Filtered sessions for the Bar Chart
  const filteredSessions = useMemo(() => {
    const list = activeBundle.sessions;
    if (sessionFilter === 'weak') {
      return list.filter(s => s.ans === 0 || (s.acc !== null && s.acc < 65));
    }
    if (sessionFilter === 'strong') {
      return list.filter(s => s.acc !== null && s.acc >= 65);
    }
    return list;
  }, [activeBundle.sessions, sessionFilter]);

  // Responsive column count for Session-by-Session Bar Chart so pages always fill rows with zero empty slots
  const [sessCols, setSessCols] = useState<number>(3);
  useEffect(() => {
    const updateCols = () => {
      const w = window.innerWidth;
      if (w >= 1120) setSessCols(3);
      else if (w >= 620) setSessCols(2);
      else setSessCols(1);
    };
    updateCols();
    window.addEventListener('resize', updateCols);
    return () => window.removeEventListener('resize', updateCols);
  }, []);

  const SESSIONS_PER_PAGE = sessCols * 2;
  const totalSessionPages = Math.max(1, Math.ceil(filteredSessions.length / SESSIONS_PER_PAGE));
  const safeSessionPage = Math.min(sessionPage, totalSessionPages - 1);
  const pagedSessions = useMemo(() => {
    const start = safeSessionPage * SESSIONS_PER_PAGE;
    return filteredSessions.slice(start, start + SESSIONS_PER_PAGE);
  }, [filteredSessions, safeSessionPage, SESSIONS_PER_PAGE]);

  useEffect(() => {
    setSessionPage(0);
  }, [selectedScope, sessionFilter, SESSIONS_PER_PAGE]);

  // Build Line Chart data (Chronological Exam Attempts or Session Progression)
  const lineSeries = useMemo(() => {
    if (activeBundle.attempts.length > 0) {
      return {
        mode: 'exams' as const,
        points: activeBundle.attempts.slice(-12).map((at, idx) => ({
          label: `E${idx + 1}`,
          title: at.title,
          primary: at.pct,
          secondary: Math.max(0, at.netPct),
          ok: at.ok,
          wr: at.wr,
          blank: at.blank,
          total: at.total,
          paceSec: at.paceSec,
          id: at.id,
          courseSlug: at.courseSlug
        }))
      };
    }
    if (activeBundle.sessions.length > 0) {
      return {
        mode: 'sessions' as const,
        points: activeBundle.sessions.slice(0, 12).map((s, idx) => ({
          label: `S${idx + 1}`,
          title: s.title,
          primary: s.acc ?? 0,
          secondary: s.comp,
          ok: s.ok,
          wr: s.wr,
          blank: s.left,
          total: s.total,
          paceSec: null as number | null,
          id: idx,
          courseSlug: s.courseSlug
        }))
      };
    }
    return {
      mode: 'sessions' as const,
      points: [
        {
          label: 'S1',
          title: 'S1',
          primary: activeBundle.accuracyPct ?? 0,
          secondary: activeBundle.completionPct,
          ok: activeBundle.correct,
          wr: activeBundle.wrong,
          blank: activeBundle.unanswered,
          total: activeBundle.totalQ,
          paceSec: null as number | null,
          id: 1,
          courseSlug: activeBundle.slug
        },
        {
          label: 'S2',
          title: 'S2',
          primary: activeBundle.accuracyPct ?? 0,
          secondary: activeBundle.completionPct,
          ok: activeBundle.correct,
          wr: activeBundle.wrong,
          blank: activeBundle.unanswered,
          total: activeBundle.totalQ,
          paceSec: null as number | null,
          id: 2,
          courseSlug: activeBundle.slug
        }
      ]
    };
  }, [activeBundle]);

  // Trajectory Diagnostics for the Line Chart card
  const lineDiagnostics = useMemo(() => {
    const pts = lineSeries.points;
    let peakPrimary = 0;
    let peakSecondary = 0;
    let peakTitle = '—';
    let aboveTargetCount = 0;
    let totalPenaltyDrop = 0;
    let totalBlank = 0;
    let totalQuestionsInPts = 0;

    pts.forEach(p => {
      if (p.primary >= peakPrimary) {
        peakPrimary = p.primary;
        peakSecondary = p.secondary;
        peakTitle = p.title;
      }
      if (p.primary >= 70) aboveTargetCount++;
      totalPenaltyDrop += Math.max(0, p.primary - p.secondary);
      totalBlank += p.blank;
      totalQuestionsInPts += Math.max(1, p.total);
    });

    const n = Math.max(1, pts.length);
    const half = Math.max(1, Math.floor(pts.length / 2));
    const earlyAvg =
      pts.slice(0, half).reduce((sum, p) => sum + p.primary, 0) / Math.max(1, half);
    const lateAvg =
      pts.slice(-half).reduce((sum, p) => sum + p.primary, 0) / Math.max(1, half);
    const delta = pts.length >= 2 ? Math.round(lateAvg - earlyAvg) : 0;

    return {
      peakPrimary,
      peakSecondary,
      peakTitle,
      delta,
      aboveTargetCount,
      totalPoints: pts.length,
      aboveTargetPct: Math.round((aboveTargetCount / n) * 100),
      avgPenaltyDrop: Math.round(totalPenaltyDrop / n),
      avgBlankPct: totalQuestionsInPts ? Math.round((totalBlank / totalQuestionsInPts) * 100) : 0,
      recentItems: pts.slice(-3).reverse()
    };
  }, [lineSeries]);

  // Smart Study Path Prescriptions (Bottleneck Session, High-Yield Shield, Next Coverage Milestone)
  const studyRoadmap = useMemo(() => {
    const sessions = activeBundle.sessions;
    // 1. Bottleneck session: session with most wrong answers or lowest accuracy among attempted sessions
    const attemptedSessions = sessions.filter(s => s.ans > 0);
    const bottleneck =
      attemptedSessions.length > 0
        ? [...attemptedSessions].sort((a, b) => {
            if (b.wr !== a.wr) return b.wr - a.wr;
            return (a.acc ?? 100) - (b.acc ?? 100);
          })[0]
        : sessions[0] || null;

    // Potential net score gain if bottleneck mistakes are turned into correct answers
    const bottleneckGainPct =
      bottleneck && activeBundle.answered > 0 && bottleneck.wr > 0
        ? Math.max(1, Math.round(((bottleneck.wr * 1.333) / activeBundle.answered) * 100))
        : 0;

    // 2. Next incomplete session to study
    const nextIncomplete =
      sessions.find(s => s.comp > 0 && s.comp < 100) ||
      sessions.find(s => s.comp === 0 && s.total > 0) ||
      sessions[0] ||
      null;

    // 3. Strongest anchor session
    const strongest =
      attemptedSessions.length > 0
        ? [...attemptedSessions].sort((a, b) => (b.acc ?? 0) - (a.acc ?? 0))[0]
        : null;

    return {
      bottleneck,
      bottleneckGainPct,
      nextIncomplete,
      strongest
    };
  }, [activeBundle]);

  const svgLineChart = useMemo(() => {
    const pts =
      lineSeries.points.length >= 2
        ? lineSeries.points
        : [
            ...lineSeries.points,
            {
              label: 'Now',
              title: 'Current',
              primary: activeBundle.accuracyPct ?? 0,
              secondary: activeBundle.completionPct,
              ok: activeBundle.correct,
              wr: activeBundle.wrong,
              blank: activeBundle.unanswered,
              total: activeBundle.totalQ,
              paceSec: null,
              id: 99,
              courseSlug: activeBundle.slug
            }
          ];
    const w = 560;
    const h = 175;
    const padX = 32;
    const padY = 18;
    const usableW = w - padX * 2;
    const usableH = h - padY * 2;
    const n = Math.max(2, pts.length);

    const coords1 = pts.map((p, i) => ({
      x: padX + (i / (n - 1)) * usableW,
      y: padY + usableH - (Math.max(0, Math.min(100, p.primary)) / 100) * usableH,
      val: p.primary,
      label: p.label,
      title: p.title
    }));
    const coords2 = pts.map((p, i) => ({
      x: padX + (i / (n - 1)) * usableW,
      y: padY + usableH - (Math.max(0, Math.min(100, p.secondary)) / 100) * usableH,
      val: p.secondary
    }));

    const smoothPath = (arr: { x: number; y: number }[]) => {
      if (!arr.length) return '';
      let d = `M ${arr[0].x.toFixed(1)} ${arr[0].y.toFixed(1)}`;
      for (let i = 0; i < arr.length - 1; i++) {
        const cx = ((arr[i].x + arr[i + 1].x) / 2).toFixed(1);
        d += ` C ${cx} ${arr[i].y.toFixed(1)}, ${cx} ${arr[i + 1].y.toFixed(1)}, ${arr[i + 1].x.toFixed(1)} ${arr[i + 1].y.toFixed(1)}`;
      }
      return d;
    };

    const line1 = smoothPath(coords1);
    const area1 = `${line1} L ${coords1[coords1.length - 1].x.toFixed(1)} ${(padY + usableH).toFixed(1)} L ${coords1[0].x.toFixed(1)} ${(padY + usableH).toFixed(1)} Z`;
    const line2 = smoothPath(coords2);

    return { w, h, padX, padY, usableH, coords1, coords2, line1, area1, line2 };
  }, [lineSeries, activeBundle]);

  // Build SVG Donut Chart segments (Correct / Wrong / Unanswered)
  const donutGeometry = useMemo(() => {
    const total = Math.max(1, activeBundle.totalQ);
    const okPct = (activeBundle.correct / total) * 100;
    const wrPct = (activeBundle.wrong / total) * 100;
    const leftPct = Math.max(0, 100 - okPct - wrPct);

    const r = 62;
    const c = 2 * Math.PI * r;
    const okLen = (okPct / 100) * c;
    const wrLen = (wrPct / 100) * c;
    const leftLen = (leftPct / 100) * c;

    return {
      r,
      c,
      okPct: Math.round(okPct),
      wrPct: Math.round(wrPct),
      leftPct: Math.round(leftPct),
      okDash: `${okLen.toFixed(2)} ${c.toFixed(2)}`,
      wrDash: `${wrLen.toFixed(2)} ${c.toFixed(2)}`,
      wrOffset: -okLen,
      leftDash: `${leftLen.toFixed(2)} ${c.toFixed(2)}`,
      leftOffset: -(okLen + wrLen)
    };
  }, [activeBundle.totalQ, activeBundle.correct, activeBundle.wrong]);

  // Helper to render a Semicircle Radial Gauge with Diagnostic Footer
  const renderRadialGauge = (
    title: string,
    subtitle: string,
    pctValue: number | null,
    strokeColor: string,
    badgeText: string,
    diagRows: { label: string; value: string; color?: string }[]
  ) => {
    const clamped = pctValue !== null ? Math.max(0, Math.min(100, pctValue)) : 0;
    const arcLen = 172.8; // pi * 55
    const filled = (clamped / 100) * arcLen;
    return (
      <div
        className="dash-card"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          textAlign: 'center',
          padding: '1rem'
        }}
      >
        <div style={{ width: '100%' }}>
          <div style={{ fontWeight: 800, fontSize: '.9rem', color: 'var(--tx)' }}>{title}</div>
          <div style={{ fontSize: '.74rem', color: 'var(--muted)', marginTop: '.15rem' }}>
            {subtitle}
          </div>
        </div>

        <div style={{ margin: '.45rem 0 .2rem', position: 'relative' }}>
          <svg
            viewBox="0 0 140 86"
            style={{ width: '9.2rem', height: '5.5rem', display: 'block', overflow: 'visible' }}
          >
            <path
              d="M 15 72 A 55 55 0 0 1 125 72"
              fill="none"
              stroke="var(--ink-s)"
              strokeWidth="12"
              strokeLinecap="butt"
            />
            <path
              d="M 15 72 A 55 55 0 0 1 125 72"
              fill="none"
              stroke={strokeColor}
              strokeWidth="12"
              strokeLinecap="butt"
              strokeDasharray={`${filled.toFixed(1)} ${arcLen}`}
            />
            <text
              x="70"
              y="62"
              textAnchor="middle"
              fontFamily="var(--disp)"
              fontWeight="900"
              fontSize="22"
              fill="var(--tx)"
            >
              {pctValue !== null ? `${faNum(pctValue, lang)}${lang === 'fa' ? '٪' : '%'}` : '—'}
            </text>
          </svg>
        </div>

        <span
          className="tag"
          style={{
            fontSize: '.73rem',
            background: 'var(--paper)',
            borderColor: 'var(--bd)',
            marginBottom: '.55rem'
          }}
        >
          {badgeText}
        </span>

        <div
          style={{
            width: '100%',
            borderTop: '1.5px dashed var(--line)',
            paddingTop: '.48rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '.28rem',
            fontSize: '.75rem'
          }}
        >
          {diagRows.map((r, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '.4rem'
              }}
            >
              <span style={{ color: 'var(--muted)', fontWeight: 700 }}>{r.label}</span>
              <b style={{ fontFamily: 'var(--mono)', color: r.color || 'var(--tx)' }}>{r.value}</b>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const ratioVal =
    activeBundle.wrong > 0
      ? (activeBundle.correct / activeBundle.wrong).toFixed(1)
      : activeBundle.correct > 0
      ? '∞'
      : '—';

  return (
    <>
      {/* TOP HEADER & DYNAMIC COURSE SCOPE SELECTOR */}
      <section className="hero" style={{ marginBottom: '1.1rem' }}>
        <i className="sq1"></i>
        <i className="sq2"></i>
        <i className="dots"></i>
        <i className="ring"></i>
        <div className="in">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '1rem',
              flexWrap: 'wrap'
            }}
          >
            <div style={{ flex: '1 1 18rem', minWidth: 0 }}>
              <span className="kick">
                {lang === 'fa' ? 'مرکز تحلیل عملکرد و آمار' : 'PERFORMANCE ANALYTICS HUB'}
              </span>
              <h1 style={{ fontSize: 'clamp(1.45rem, 4.5vw, 2.25rem)', marginBottom: '.35rem' }}>
                {lang === 'fa' ? 'تحلیل جامع عملکرد مطالعاتی' : 'Student Performance Analytics'}
              </h1>
              <p className="lead" style={{ marginBottom: 0 }}>
                {lang === 'fa'
                  ? 'کالبدشکافی دقیق تراز، ریسک نمره منفی، روند آزمون‌ها، تسلط بر سؤالات پرتکرار و نقشه راه مطالعه.'
                  : 'Deep-dive clinical board analytics across your courses, sessions, and timed exams.'}
              </p>
            </div>

            {/* Course Scope Search Box */}
            <div
              style={{
                background: 'var(--card)',
                border: '2px solid var(--bd)',
                boxShadow: '4px 4px 0 var(--sh)',
                padding: '.75rem .9rem',
                minWidth: 'min(100%, 19.5rem)',
                flex: '1 1 21rem',
                position: 'relative'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '.4rem',
                  marginBottom: '.38rem'
                }}
              >
                <label
                  htmlFor="analytics-course-search"
                  style={{
                    display: 'block',
                    fontSize: '.75rem',
                    fontWeight: 800,
                    color: 'var(--muted)',
                    textTransform: 'uppercase'
                  }}
                >
                  {lang === 'fa' ? 'جستجو و انتخاب درس:' : 'Search & Select Course:'}
                </label>
                <span
                  className="tag gold"
                  style={{
                    fontSize: '.68rem',
                    padding: '.1rem .42rem',
                    maxWidth: '11.5rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                  title={activeBundle.title}
                >
                  {selectedScope === '__ALL__'
                    ? lang === 'fa'
                      ? `همه دروس (${faNum(courseBundles.length, 'fa')})`
                      : `All (${courseBundles.length})`
                    : activeBundle.shortName}
                </span>
              </div>

              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="analytics-course-search"
                  type="search"
                  value={courseSearch}
                  onFocus={() => setCourseSearchFocused(true)}
                  onBlur={() => setTimeout(() => setCourseSearchFocused(false), 180)}
                  onChange={e => setCourseSearch(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (filteredCourseBundles.length > 0) {
                        setSelectedScope(filteredCourseBundles[0].slug);
                        setCourseSearchFocused(false);
                      }
                    }
                  }}
                  placeholder={
                    lang === 'fa'
                      ? 'جستجوی نام درس (مثلاً: ریه، قلب، دهان...)'
                      : 'Search courses (e.g. Pulmonology, Cardio...)'
                  }
                  style={{
                    width: '100%',
                    height: '2.4rem',
                    border: '2px solid var(--bd)',
                    background: 'var(--paper)',
                    color: 'var(--tx)',
                    paddingInlineStart: '.7rem',
                    paddingInlineEnd: '2.1rem',
                    font: 'inherit',
                    fontWeight: 700,
                    fontSize: '.83rem'
                  }}
                />
                {courseSearch ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setCourseSearch('')}
                    style={{
                      position: 'absolute',
                      insetInlineEnd: '.4rem',
                      background: 'transparent',
                      border: 0,
                      color: 'var(--muted)',
                      cursor: 'pointer',
                      fontWeight: 900,
                      fontSize: '1rem',
                      lineHeight: 1,
                      padding: '.2rem'
                    }}
                  >
                    ×
                  </button>
                ) : (
                  <span
                    style={{
                      position: 'absolute',
                      insetInlineEnd: '.55rem',
                      color: 'var(--muted)',
                      pointerEvents: 'none',
                      display: 'inline-flex'
                    }}
                  >
                    <Icon name="search" />
                  </span>
                )}
              </div>

              {/* Live Search Results Dropdown when typing/focused */}
              {(courseSearchFocused || courseSearch.trim().length > 0) && (
                <div
                  style={{
                    marginTop: '.35rem',
                    maxHeight: '9.5rem',
                    overflowY: 'auto',
                    border: '1.5px solid var(--bd)',
                    background: 'var(--paper)',
                    display: 'flex',
                    flexDirection: 'column'
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedScope('__ALL__');
                      setCourseSearch('');
                      setCourseSearchFocused(false);
                    }}
                    style={{
                      textAlign: 'start',
                      padding: '.4rem .6rem',
                      fontSize: '.78rem',
                      fontWeight: selectedScope === '__ALL__' ? 900 : 700,
                      background: selectedScope === '__ALL__' ? 'var(--teal-s)' : 'transparent',
                      color: 'var(--tx)',
                      border: 0,
                      borderBottom: '1px solid var(--line)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <span>
                      {lang === 'fa'
                        ? `📊 همه دروس اکانت (${faNum(courseBundles.length, 'fa')} درس)`
                        : `📊 All Enrolled Courses (${courseBundles.length})`}
                    </span>
                    {selectedScope === '__ALL__' && <span>✓</span>}
                  </button>
                  {filteredCourseBundles.length === 0 ? (
                    <div
                      style={{
                        padding: '.5rem .6rem',
                        fontSize: '.76rem',
                        color: 'var(--muted)',
                        textAlign: 'center'
                      }}
                    >
                      {lang === 'fa' ? 'درسی با این عبارت یافت نشد.' : 'No matching course found.'}
                    </div>
                  ) : (
                    filteredCourseBundles.map(b => (
                      <button
                        key={b.slug}
                        type="button"
                        onClick={() => {
                          setSelectedScope(b.slug);
                          setCourseSearch('');
                          setCourseSearchFocused(false);
                        }}
                        style={{
                          textAlign: 'start',
                          padding: '.4rem .6rem',
                          fontSize: '.78rem',
                          fontWeight: selectedScope === b.slug ? 900 : 700,
                          background: selectedScope === b.slug ? 'var(--mustard-s)' : 'transparent',
                          color: 'var(--tx)',
                          border: 0,
                          borderBottom: '1px solid var(--line)',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '.4rem'
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {b.title}
                        </span>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: '.7rem', color: 'var(--muted)', flexShrink: 0 }}>
                          {faNum(b.completionPct, lang)}% {selectedScope === b.slug ? '✓' : ''}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Quick Scope Pills */}
              {courseBundles.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    gap: '.35rem',
                    flexWrap: 'wrap',
                    marginTop: '.55rem'
                  }}
                >
                  <button
                    type="button"
                    className={`chip${selectedScope === '__ALL__' ? ' on' : ''}`}
                    style={{
                      fontSize: '.72rem',
                      padding: '.2rem .55rem',
                      flex: '1 1 auto',
                      textAlign: 'center',
                      justifyContent: 'center'
                    }}
                    onClick={() => setSelectedScope('__ALL__')}
                  >
                    {lang === 'fa' ? 'تحلیل کل' : 'All Courses'}
                  </button>
                  {filteredCourseBundles.map(b => (
                    <button
                      key={b.slug}
                      type="button"
                      className={`chip${selectedScope === b.slug ? ' on' : ''}`}
                      style={{
                        fontSize: '.72rem',
                        padding: '.2rem .55rem',
                        flex: '1 1 auto',
                        textAlign: 'center',
                        justifyContent: 'center'
                      }}
                      onClick={() => setSelectedScope(b.slug)}
                    >
                      {b.shortName}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 4 High-Density Diagnostic Volume & Efficiency Counters */}
          <div
            className="stats"
            style={{
              marginTop: '1rem',
              marginBottom: 0
            }}
          >
            <div className="stat g-navy">
              <div className="v">
                {faNum(activeBundle.answered, lang)} / {faNum(activeBundle.totalQ, lang)}
              </div>
              <div className="l">
                {lang === 'fa'
                  ? `پوشش بانک سؤال (${faNum(activeBundle.sessionsCompleted, 'fa')} از ${faNum(
                      activeBundle.sessions.length,
                      'fa'
                    )} جلسه کامل)`
                  : `Bank Coverage (${activeBundle.sessionsCompleted}/${activeBundle.sessions.length} sessions done)`}
              </div>
            </div>
            <div className="stat g-teal">
              <div className="v">
                {activeBundle.accuracyPct !== null
                  ? `${faNum(activeBundle.accuracyPct, lang)}${lang === 'fa' ? '٪' : '%'}`
                  : '—'}
              </div>
              <div className="l">
                {lang === 'fa'
                  ? `دقت خام (${faNum(activeBundle.correct, 'fa')} درست · ${faNum(
                      activeBundle.wrong,
                      'fa'
                    )} غلط · کسر منفی: ${faNum(activeBundle.penaltyLossPts, 'fa')}٪-)`
                  : `Raw Accuracy (${activeBundle.correct} OK · ${activeBundle.wrong} Wrong · -${activeBundle.penaltyLossPts}% penalty)`}
              </div>
            </div>
            <div className="stat g-rust">
              <div className="v">
                {activeBundle.avgPaceSec !== null
                  ? `${faNum(activeBundle.avgPaceSec, lang)}${lang === 'fa' ? ' ثانیه' : 's / Q'}`
                  : faNum(activeBundle.examsCount, lang)}
              </div>
              <div className="l">
                {activeBundle.avgPaceSec !== null
                  ? lang === 'fa'
                    ? `سرعت در ${faNum(activeBundle.examsCount, 'fa')} آزمون (${
                        activeBundle.avgPaceSec <= 60
                          ? faNum(60 - activeBundle.avgPaceSec, 'fa') + ' ثانیه سریع‌تر از استاندارد'
                          : faNum(activeBundle.avgPaceSec - 60, 'fa') + ' ثانیه کندتر از استاندارد'
                      })`
                    : `Pace across ${activeBundle.examsCount} exams (${
                        activeBundle.avgPaceSec <= 60
                          ? 60 - activeBundle.avgPaceSec + 's faster than 60s std'
                          : activeBundle.avgPaceSec - 60 + 's slower than 60s std'
                      })`
                  : lang === 'fa'
                  ? `${faNum(activeBundle.examsCount, 'fa')} کارنامه آزمون زمان‌دار ثبت‌شده`
                  : `${activeBundle.examsCount} Timed Exams Recorded`}
              </div>
            </div>
            <div className="stat g-mustard">
              <div className="v">
                {faNum(activeBundle.wrong + activeBundle.repUnseen, lang)}
              </div>
              <div className="l">
                {lang === 'fa'
                  ? `صف مرور هوشمند (${faNum(activeBundle.wrong, 'fa')} غلط · ${faNum(
                      activeBundle.saved,
                      'fa'
                    )} نشان‌شده · ${faNum(activeBundle.notes, 'fa')} یادداشت)`
                  : `Review Queue (${activeBundle.wrong} wrong · ${activeBundle.saved} saved · ${activeBundle.notes} notes)`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ROW 1: 3 RADIAL GAUGES WITH CLINICAL BOARD DIAGNOSTICS */}
      <div
        className="anl-gauges-3"
        style={{
          marginBottom: '1.1rem'
        }}
      >
        {renderRadialGauge(
          lang === 'fa' ? 'تراز خالص با نمره منفی (۱/۳-)' : 'Net Score (with -1/3 Penalty)',
          lang === 'fa'
            ? 'استاندارد آزمون‌های علوم پایه و پره‌اینترنی'
            : 'Standard medical board penalty formula',
          activeBundle.netScorePct,
          'var(--teal)',
          activeBundle.netScorePct !== null
            ? activeBundle.netScorePct >= 65
              ? lang === 'fa'
                ? 'تراز عالی و ایمن برای آزمون'
                : 'Strong Net Board Standing'
              : lang === 'fa'
              ? 'نیازمند کاهش تست‌های شک‌دار'
              : 'Reduce risky guesses'
            : lang === 'fa'
            ? 'هنوز پاسخی ثبت نشده'
            : 'No answers yet',
          [
            {
              label: lang === 'fa' ? 'نسبت پاسخ درست به غلط:' : 'Correct-to-Wrong Ratio:',
              value:
                ratioVal !== '—'
                  ? `${lang === 'fa' ? faNum(ratioVal, 'fa') : ratioVal} : ${faNum(1, lang)}`
                  : '—',
              color:
                activeBundle.wrong === 0 || activeBundle.correct / Math.max(1, activeBundle.wrong) >= 3
                  ? 'var(--teal)'
                  : 'var(--rust)'
            },
            {
              label: lang === 'fa' ? 'فاصله تا مرز تسلط (۷۰٪):' : 'Distance to 70% Target:',
              value:
                activeBundle.netScorePct !== null
                  ? activeBundle.netScorePct >= 70
                    ? lang === 'fa'
                      ? `+${faNum(activeBundle.netScorePct - 70, 'fa')}٪ بالاتر از هدف`
                      : `+${activeBundle.netScorePct - 70}% above target`
                    : lang === 'fa'
                    ? `${faNum(70 - activeBundle.netScorePct, 'fa')}٪ تا حدنصاب`
                    : `${70 - activeBundle.netScorePct}% to target`
                  : '—'
            }
          ]
        )}

        {renderRadialGauge(
          lang === 'fa' ? 'تسلط بر سؤالات پرتکرار (۳+ آزمون)' : 'High-Yield Mastery (3+ Exams)',
          lang === 'fa'
            ? 'سؤالات کلیدی تکرارشده در ۳ دوره امتحانی یا بیشتر'
            : 'Questions repeated in 3 or more past exams',
          activeBundle.repPct,
          'var(--mustard)',
          activeBundle.repTotal > 0
            ? lang === 'fa'
              ? `${faNum(activeBundle.repOk, 'fa')} از ${faNum(activeBundle.repTotal, 'fa')} سؤال پرتکرار`
              : `${activeBundle.repOk} of ${activeBundle.repTotal} high-yield Qs`
            : lang === 'fa'
            ? 'فاقد سؤال پرتکرار'
            : 'No 3+ exam tags',
          [
            {
              label: lang === 'fa' ? 'دقت در پرتکرارهای زده‌شده:' : 'Attempted High-Yield Acc:',
              value:
                activeBundle.repAttemptedPct !== null
                  ? `${faNum(activeBundle.repAttemptedPct, lang)}% (${faNum(
                      activeBundle.repOk,
                      lang
                    )}/${faNum(activeBundle.repAnswered, lang)})`
                  : '—',
              color:
                (activeBundle.repAttemptedPct ?? 0) >= 75 ? 'var(--teal)' : 'var(--mustard)'
            },
            {
              label: lang === 'fa' ? 'پرتکرارهای نیازمند اقدام:' : 'High-Yield Action Needed:',
              value:
                lang === 'fa'
                  ? `${faNum(activeBundle.repWrong, 'fa')} غلط · ${faNum(
                      activeBundle.repUnseen,
                      'fa'
                    )} نزده`
                  : `${activeBundle.repWrong} wrong · ${activeBundle.repUnseen} unseen`,
              color: activeBundle.repWrong > 0 ? 'var(--rust)' : 'var(--tx)'
            }
          ]
        )}

        {renderRadialGauge(
          lang === 'fa' ? 'میانگین تراز آزمون‌های شبیه‌ساز' : 'Timed Exam Average Score',
          lang === 'fa'
            ? 'میانگین عملکرد در آزمون‌های زمان‌دار ثبت‌شده'
            : 'Average score across completed timed exams',
          activeBundle.avgExamScore,
          'var(--rust)',
          activeBundle.examsCount > 0
            ? lang === 'fa'
              ? `محاسبه‌شده از ${faNum(activeBundle.examsCount, 'fa')} کارنامه`
              : `Across ${activeBundle.examsCount} exam attempts`
            : lang === 'fa'
            ? 'هنوز آزمونی ثبت نشده'
            : 'No timed exams taken',
          [
            {
              label: lang === 'fa' ? 'میانگین تراز خالص آزمون‌ها:' : 'Avg Exam Net Score:',
              value:
                activeBundle.avgExamNetScore !== null
                  ? `${faNum(activeBundle.avgExamNetScore, lang)}%`
                  : '—',
              color: (activeBundle.avgExamNetScore ?? 0) >= 65 ? 'var(--teal)' : 'var(--rust)'
            },
            {
              label: lang === 'fa' ? 'دامنه نوسان کارنامه‌ها:' : 'Exam Score Range:',
              value:
                activeBundle.minExamScore !== null && activeBundle.maxExamScore !== null
                  ? `${faNum(activeBundle.minExamScore, lang)}% – ${faNum(
                      activeBundle.maxExamScore,
                      lang
                    )}%`
                  : '—'
            }
          ]
        )}
      </div>

      {/* ROW 2: DONUT / PIE CHART (LEFT) + ENRICHED LINE / AREA CHART & TRAJECTORY KPIs (RIGHT) */}
      <div className="dash-grid" style={{ marginBottom: '1.1rem' }}>
        {/* 1. Donut / Pie Chart + Error & Priority Anatomy */}
        <div
          className="dash-card"
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '.75rem' }}
        >
          <div>
            <h3>
              <Icon name="chart" />{' '}
              {lang === 'fa'
                ? 'نمودار گرد توزیع بانک سؤال و کالبدشکافی خطاها'
                : 'Question Bank Distribution & Error Anatomy'}
            </h3>
            <p className="stnote" style={{ marginBottom: '.65rem' }}>
              {lang === 'fa'
                ? `سهم پاسخ‌های صحیح، نادرست و سؤالات نزده به‌همراه اولویت‌های مرور در «${activeBundle.shortName}»`
                : `Proportion of Correct, Wrong, and Unanswered questions plus revision breakdown in ${activeBundle.shortName}`}
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-around',
              gap: '1.1rem',
              flexWrap: 'wrap',
              padding: '.2rem 0'
            }}
          >
            <div style={{ position: 'relative', width: '156px', height: '156px', flexShrink: 0 }}>
              <svg viewBox="0 0 160 160" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                <circle
                  cx="80"
                  cy="80"
                  r={donutGeometry.r}
                  fill="none"
                  stroke="var(--ink-s)"
                  strokeWidth="22"
                />
                {activeBundle.correct > 0 && (
                  <circle
                    cx="80"
                    cy="80"
                    r={donutGeometry.r}
                    fill="none"
                    stroke="var(--teal)"
                    strokeWidth="22"
                    strokeDasharray={donutGeometry.okDash}
                    strokeDashoffset={0}
                  />
                )}
                {activeBundle.wrong > 0 && (
                  <circle
                    cx="80"
                    cy="80"
                    r={donutGeometry.r}
                    fill="none"
                    stroke="var(--rust)"
                    strokeWidth="22"
                    strokeDasharray={donutGeometry.wrDash}
                    strokeDashoffset={donutGeometry.wrOffset}
                  />
                )}
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  pointerEvents: 'none'
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--disp)',
                    fontWeight: 900,
                    fontSize: '1.35rem',
                    lineHeight: 1.1
                  }}
                >
                  {faNum(activeBundle.completionPct, lang)}
                  {lang === 'fa' ? '٪' : '%'}
                </span>
                <span style={{ fontSize: '.7rem', fontWeight: 800, color: 'var(--muted)' }}>
                  {lang === 'fa' ? 'پوشش کل' : 'Completed'}
                </span>
              </div>
            </div>

            <div style={{ flex: '1 1 11rem', display: 'flex', flexDirection: 'column', gap: '.45rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '.38rem .65rem',
                  background: 'var(--teal-s)',
                  border: '1.5px solid var(--bd)',
                  fontSize: '.82rem',
                  fontWeight: 700
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.4rem' }}>
                  <i style={{ width: '.65rem', height: '.65rem', background: 'var(--teal)', display: 'inline-block', border: '1px solid var(--bd)' }} />
                  {lang === 'fa' ? 'پاسخ صحیح' : 'Correct'}
                </span>
                <b style={{ fontFamily: 'var(--mono)' }}>
                  {faNum(donutGeometry.okPct, lang)}% ({faNum(activeBundle.correct, lang)})
                </b>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '.38rem .65rem',
                  background: 'var(--rust-s)',
                  border: '1.5px solid var(--bd)',
                  fontSize: '.82rem',
                  fontWeight: 700
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.4rem' }}>
                  <i style={{ width: '.65rem', height: '.65rem', background: 'var(--rust)', display: 'inline-block', border: '1px solid var(--bd)' }} />
                  {lang === 'fa' ? 'پاسخ نادرست' : 'Mistakes'}
                </span>
                <b style={{ fontFamily: 'var(--mono)' }}>
                  {faNum(donutGeometry.wrPct, lang)}% ({faNum(activeBundle.wrong, lang)})
                </b>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '.38rem .65rem',
                  background: 'var(--paper)',
                  border: '1.5px solid var(--bd)',
                  fontSize: '.82rem',
                  fontWeight: 700
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.4rem' }}>
                  <i style={{ width: '.65rem', height: '.65rem', background: 'var(--ink-s)', display: 'inline-block', border: '1px solid var(--bd)' }} />
                  {lang === 'fa' ? 'بی‌پاسخ (مانده)' : 'Unanswered'}
                </span>
                <b style={{ fontFamily: 'var(--mono)' }}>
                  {faNum(donutGeometry.leftPct, lang)}% ({faNum(activeBundle.unanswered, lang)})
                </b>
              </div>
            </div>
          </div>

          {/* Error & Revision Priority Anatomy Box */}
          <div
            style={{
              background: 'var(--paper)',
              border: '1.5px solid var(--bd)',
              padding: '.6rem .75rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '.5rem'
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.1rem' }}>
              <span style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--muted)' }}>
                {lang === 'fa' ? 'غلط‌های پرتکرار (۳+ آزمون)' : 'High-Yield Mistakes (3+)'}
              </span>
              <b style={{ fontFamily: 'var(--mono)', fontSize: '.86rem', color: activeBundle.repWrong > 0 ? 'var(--rust)' : 'var(--teal)' }}>
                {faNum(activeBundle.repWrong, lang)} {lang === 'fa' ? 'سؤال کلیدی' : 'critical Qs'}
              </b>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.1rem' }}>
              <span style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--muted)' }}>
                {lang === 'fa' ? 'پرتکرارهای هنوز دیده‌نشده' : 'Unseen High-Yield Qs'}
              </span>
              <b style={{ fontFamily: 'var(--mono)', fontSize: '.86rem', color: 'var(--mustard)' }}>
                {faNum(activeBundle.repUnseen, lang)} {lang === 'fa' ? 'سؤال نزده' : 'unanswered'}
              </b>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.1rem' }}>
              <span style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--muted)' }}>
                {lang === 'fa' ? 'غلط‌های نشان‌شده (مارک‌دار)' : 'Bookmarked Mistakes'}
              </span>
              <b style={{ fontFamily: 'var(--mono)', fontSize: '.86rem', color: 'var(--tx)' }}>
                {faNum(activeBundle.wrongMarked, lang)} {lang === 'fa' ? 'مورد' : 'marked wrong'}
              </b>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.1rem' }}>
              <span style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--muted)' }}>
                {lang === 'fa' ? 'جلسات به حدنصاب رسیده (≥۷۰٪)' : 'Mastered Sessions (≥70%)'}
              </span>
              <b style={{ fontFamily: 'var(--mono)', fontSize: '.86rem', color: 'var(--teal)' }}>
                {faNum(activeBundle.sessionsMastered, lang)} / {faNum(activeBundle.sessions.length, lang)}{' '}
                {lang === 'fa' ? 'جلسه' : 'sessions'}
              </b>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              gap: '.45rem',
              flexWrap: 'wrap',
              paddingTop: '.55rem',
              borderTop: '1.5px dashed var(--line)'
            }}
          >
            <Link className="btn sm rust" style={{ flex: '1 1 auto' }} href="/list/wrong">
              {trApp('kindWrong', lang)} ({faNum(activeBundle.wrong, lang)})
            </Link>
            <Link className="btn sm alt" style={{ flex: '1 1 auto' }} href="/list/repeated">
              {trApp('kindRepeated', lang)} ({faNum(activeBundle.repTotal, lang)})
            </Link>
            <Link className="btn sm alt" style={{ flex: '1 1 auto' }} href="/list/unanswered">
              {trApp('kindUnanswered', lang)} ({faNum(activeBundle.unanswered, lang)})
            </Link>
          </div>
        </div>

        {/* 2. Smooth Line / Area Chart + Trajectory KPIs & Recent Milestones (ZERO EMPTY SPACE) */}
        <div
          className="dash-card"
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '.7rem' }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, border: 0, padding: 0 }}>
                <Icon name="chart" />{' '}
                {lineSeries.mode === 'exams'
                  ? lang === 'fa'
                    ? 'نمودار خطی روند کارنامه‌ها و تحلیل نوسان تراز'
                    : 'Exam Score & Net Trend (Line Chart)'
                  : lang === 'fa'
                  ? 'نمودار خطی منحنی دقت و پیشرفت جلسات'
                  : 'Session Accuracy & Completion Curve'}
              </h3>
              <span className="tag ok" style={{ fontSize: '.72rem' }}>
                {lineSeries.mode === 'exams'
                  ? lang === 'fa'
                    ? 'سبز: درصد خام · طلایی: تراز با نمره منفی'
                    : 'Teal: Raw % · Gold: Net %'
                  : lang === 'fa'
                  ? 'سبز: دقت پاسخ · طلایی: تکمیل جلسه'
                  : 'Teal: Accuracy % · Gold: Completion %'}
              </span>
            </div>
            <p className="stnote" style={{ marginTop: '.25rem', marginBottom: 0 }}>
              {lineSeries.mode === 'exams'
                ? lang === 'fa'
                  ? 'تحلیل شیب پیشرفت، سقف تراز، نرخ عبور از مرز ۷۰٪ و تأثیر نمره منفی در آزمون‌های اخیر.'
                  : 'Trajectory momentum, peak score, 70% mastery hit rate, and negative-mark impact across exams.'
                : lang === 'fa'
                ? 'مقایسه دقت پاسخگویی و درصد پیشروی در جلسات درس (خط‌چین قرمز مرز تسلط ۷۰٪ را نشان می‌دهد).'
                : 'Session accuracy vs completion curve (dashed line at 70% marks target mastery threshold).'}
            </p>
          </div>

          {/* 4 Trajectory Diagnostic KPIs (Fills upper-middle area with high-value metrics) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '.5rem'
            }}
          >
            <div
              style={{
                background: 'var(--paper)',
                border: '1.5px solid var(--bd)',
                padding: '.45rem .65rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '.1rem'
              }}
            >
              <span style={{ fontSize: '.69rem', fontWeight: 700, color: 'var(--muted)' }}>
                {lang === 'fa' ? 'بهترین رکورد ثبت‌شده (سقف تراز)' : 'Peak Score Achieved'}
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '.35rem' }}>
                <b style={{ fontFamily: 'var(--mono)', fontSize: '.95rem', color: 'var(--teal)' }}>
                  {faNum(lineDiagnostics.peakPrimary, lang)}%
                </b>
                <span style={{ fontSize: '.7rem', fontFamily: 'var(--mono)', color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {lang === 'fa'
                    ? `خالص: ${faNum(lineDiagnostics.peakSecondary, 'fa')}٪`
                    : `Net: ${lineDiagnostics.peakSecondary}%`}
                </span>
              </div>
            </div>

            <div
              style={{
                background: 'var(--paper)',
                border: '1.5px solid var(--bd)',
                padding: '.45rem .65rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '.1rem'
              }}
            >
              <span style={{ fontSize: '.69rem', fontWeight: 700, color: 'var(--muted)' }}>
                {lang === 'fa' ? 'شیب روند و شتاب اخیر' : 'Recent Trajectory Momentum'}
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '.35rem' }}>
                <b
                  style={{
                    fontFamily: 'var(--mono)',
                    fontSize: '.95rem',
                    color:
                      lineDiagnostics.delta > 0
                        ? 'var(--teal)'
                        : lineDiagnostics.delta < 0
                        ? 'var(--rust)'
                        : 'var(--tx)'
                  }}
                >
                  {lineDiagnostics.delta > 0
                    ? `+${faNum(lineDiagnostics.delta, lang)}%`
                    : `${faNum(lineDiagnostics.delta, lang)}%`}
                </b>
                <span style={{ fontSize: '.7rem', fontWeight: 800, color: 'var(--muted)' }}>
                  {lineDiagnostics.delta > 2
                    ? lang === 'fa'
                      ? 'صعودی ↑'
                      : 'Improving ↑'
                    : lineDiagnostics.delta < -2
                    ? lang === 'fa'
                      ? 'افت تراز ↓'
                      : 'Dipping ↓'
                    : lang === 'fa'
                    ? 'پایدار →'
                    : 'Steady →'}
                </span>
              </div>
            </div>

            <div
              style={{
                background: 'var(--paper)',
                border: '1.5px solid var(--bd)',
                padding: '.45rem .65rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '.1rem'
              }}
            >
              <span style={{ fontSize: '.69rem', fontWeight: 700, color: 'var(--muted)' }}>
                {lang === 'fa' ? 'عبور از مرز تسلط (≥۷۰٪)' : 'Target Mastery Hit Rate (≥70%)'}
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '.35rem' }}>
                <b style={{ fontFamily: 'var(--mono)', fontSize: '.92rem', color: 'var(--tx)' }}>
                  {faNum(lineDiagnostics.aboveTargetCount, lang)} / {faNum(lineDiagnostics.totalPoints, lang)}
                </b>
                <span style={{ fontSize: '.7rem', fontFamily: 'var(--mono)', color: 'var(--teal)', fontWeight: 800 }}>
                  {faNum(lineDiagnostics.aboveTargetPct, lang)}%
                </span>
              </div>
            </div>

            <div
              style={{
                background: 'var(--paper)',
                border: '1.5px solid var(--bd)',
                padding: '.45rem .65rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '.1rem'
              }}
            >
              <span style={{ fontSize: '.69rem', fontWeight: 700, color: 'var(--muted)' }}>
                {lineSeries.mode === 'exams'
                  ? lang === 'fa'
                    ? 'میانگین کسر منفی و نزده'
                    : 'Avg Penalty & Blank Rate'
                  : lang === 'fa'
                  ? 'کسر نمره منفی کل'
                  : 'Overall Penalty Drag'}
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '.35rem' }}>
                <b style={{ fontFamily: 'var(--mono)', fontSize: '.92rem', color: 'var(--rust)' }}>
                  -{faNum(lineDiagnostics.avgPenaltyDrop, lang)}%
                </b>
                <span style={{ fontSize: '.7rem', fontFamily: 'var(--mono)', color: 'var(--muted)' }}>
                  {lang === 'fa'
                    ? `نزده: ${faNum(lineDiagnostics.avgBlankPct, 'fa')}٪`
                    : `Blank: ${lineDiagnostics.avgBlankPct}%`}
                </span>
              </div>
            </div>
          </div>

          {/* SVG Line Chart */}
          <div
            style={{
              background: 'var(--paper)',
              border: '2px solid var(--bd)',
              padding: '.65rem .6rem .35rem',
              overflowX: 'auto'
            }}
          >
            <svg
              viewBox={`0 0 ${svgLineChart.w} ${svgLineChart.h + 22}`}
              style={{ width: '100%', height: '165px', display: 'block', overflow: 'visible' }}
              role="img"
              aria-label="Performance Trend Line Chart"
            >
              <defs>
                <linearGradient id="anlGradTeal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--teal)" stopOpacity="0.42" />
                  <stop offset="100%" stopColor="var(--teal)" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 25, 50, 70, 100].map(g => {
                const y = svgLineChart.padY + svgLineChart.usableH - (g / 100) * svgLineChart.usableH;
                const isTarget = g === 70;
                return (
                  <g key={g}>
                    <line
                      x1={svgLineChart.padX}
                      y1={y}
                      x2={svgLineChart.w - svgLineChart.padX}
                      y2={y}
                      stroke={isTarget ? 'var(--rust)' : 'var(--line)'}
                      strokeDasharray={isTarget ? '6 3' : '3 3'}
                      strokeWidth={isTarget ? '1.4' : '1'}
                    />
                    <text
                      x={4}
                      y={y + 4}
                      fontSize="10"
                      fontWeight={isTarget ? '800' : '500'}
                      fill={isTarget ? 'var(--rust)' : 'var(--muted)'}
                      fontFamily="var(--mono)"
                    >
                      {g}%
                    </text>
                  </g>
                );
              })}

              <path d={svgLineChart.area1} fill="url(#anlGradTeal)" />
              <path d={svgLineChart.line1} fill="none" stroke="var(--teal)" strokeWidth="3" />
              <path d={svgLineChart.line2} fill="none" stroke="var(--mustard)" strokeWidth="2.5" strokeDasharray="5 3" />

              {svgLineChart.coords1.map((pt, idx) => (
                <g key={idx}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="4.5"
                    fill="var(--teal)"
                    stroke="var(--card)"
                    strokeWidth="2"
                  >
                    <title>{`${pt.title}: ${pt.val}%`}</title>
                  </circle>
                  <circle
                    cx={svgLineChart.coords2[idx].x}
                    cy={svgLineChart.coords2[idx].y}
                    r="3.8"
                    fill="var(--mustard)"
                    stroke="var(--bd)"
                    strokeWidth="1.5"
                  />
                  <text
                    x={pt.x}
                    y={svgLineChart.h + 15}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    fill="var(--ink-2)"
                    fontFamily="var(--mono)"
                  >
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* Recent Exam / Session Log Strip + Action Buttons */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '.38rem',
              paddingTop: '.45rem',
              borderTop: '1.5px dashed var(--line)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '.74rem', fontWeight: 800, color: 'var(--muted)' }}>
              <span>
                {lineSeries.mode === 'exams'
                  ? lang === 'fa'
                    ? 'واپسین کارنامه‌های ثبت‌شده:'
                    : 'Latest Recorded Exam Attempts:'
                  : lang === 'fa'
                  ? 'خلاصه آخرین جلسات تحلیل‌شده:'
                  : 'Latest Analyzed Sessions:'}
              </span>
              <Link href="/exams" style={{ color: 'var(--teal)', fontWeight: 800 }}>
                {lang === 'fa' ? 'مشاهده همه آزمون‌ها ←' : 'All Exams →'}
              </Link>
            </div>

            <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
              {lineDiagnostics.recentItems.map((it, i) => (
                <div
                  key={i}
                  style={{
                    flex: '1 1 8.5rem',
                    background: 'var(--paper)',
                    border: '1.5px solid var(--bd)',
                    padding: '.32rem .55rem',
                    fontSize: '.74rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '.35rem'
                  }}
                >
                  <span style={{ fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {it.label}: {it.title}
                  </span>
                  <span style={{ fontFamily: 'var(--mono)', fontWeight: 800, color: it.primary >= 70 ? 'var(--teal)' : 'var(--mustard)', flexShrink: 0 }}>
                    {faNum(it.primary, lang)}% ({faNum(it.ok, lang)}/{faNum(it.total, lang)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ROW 2.5: ACTIONABLE STUDY ROADMAP & PRIORITY PRESCRIPTION */}
      <div className="dash-card" style={{ marginBottom: '1.1rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '.75rem',
            flexWrap: 'wrap',
            marginBottom: '.8rem'
          }}
        >
          <div>
            <h3 style={{ margin: 0, border: 0, padding: 0 }}>
              <Icon name="bolt" />{' '}
              {lang === 'fa'
                ? `نسخه‌ی تحلیلی و مسیر پیشنهادی مطالعه (${activeBundle.shortName})`
                : `Actionable Study Roadmap & Priority Prescription (${activeBundle.shortName})`}
            </h3>
            <div style={{ fontSize: '.78rem', color: 'var(--muted)', marginTop: '.2rem' }}>
              {lang === 'fa'
                ? 'اولویت‌بندی هوشمند مباحث بر اساس بیشترین بازدهی در ارتقای تراز کل و کاهش نمره منفی'
                : 'Data-driven study priorities ranked by highest net score gain and board exam impact'}
            </div>
          </div>
          {!isGuestMode && (
            <Link className="btn sm teal" href="/builder">
              <Icon name="sliders" />{' '}
              {lang === 'fa' ? 'ساخت آزمون جبرانی هوشمند' : 'Build Remediation Quiz'}
            </Link>
          )}
        </div>

        <div className="anl-gauges-3" style={{ marginBottom: 0 }}>
          {/* Priority 1: Bottleneck Session */}
          <div
            style={{
              border: '2px solid var(--bd)',
              background: 'var(--paper)',
              boxShadow: '3px 3px 0 var(--rust)',
              padding: '.85rem .95rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '.55rem'
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.4rem', marginBottom: '.35rem' }}>
                <span className="tag bad" style={{ fontSize: '.68rem' }}>
                  {lang === 'fa' ? 'اولویت ۱ · جبران تراز' : 'PRIORITY 1 · BOTTLENECK'}
                </span>
                {studyRoadmap.bottleneckGainPct > 0 && (
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '.73rem', fontWeight: 800, color: 'var(--teal)' }}>
                    +{faNum(studyRoadmap.bottleneckGainPct, lang)}% {lang === 'fa' ? 'رشد تراز کل' : 'Net Boost'}
                  </span>
                )}
              </div>
              <div style={{ fontWeight: 800, fontSize: '.9rem', color: 'var(--tx)', marginBottom: '.25rem' }}>
                {studyRoadmap.bottleneck
                  ? studyRoadmap.bottleneck.title
                  : lang === 'fa'
                  ? 'بدون نقطه ضعف ثبت‌شده'
                  : 'No weak session detected'}
              </div>
              <p style={{ fontSize: '.76rem', color: 'var(--muted)', margin: 0, lineHeight: 1.55 }}>
                {studyRoadmap.bottleneck
                  ? lang === 'fa'
                    ? `دارای ${faNum(studyRoadmap.bottleneck.wr, 'fa')} پاسخ غلط از ${faNum(
                        studyRoadmap.bottleneck.ans,
                        'fa'
                      )} تست زده‌شده (دقت: ${
                        studyRoadmap.bottleneck.acc !== null
                          ? faNum(studyRoadmap.bottleneck.acc, 'fa') + '٪'
                          : '—'
                      }). مرور این مبحث سریع‌ترین جهش تراز را ایجاد می‌کند.`
                    : `${studyRoadmap.bottleneck.wr} wrong out of ${
                        studyRoadmap.bottleneck.ans
                      } answered (Accuracy: ${
                        studyRoadmap.bottleneck.acc !== null
                          ? studyRoadmap.bottleneck.acc + '%'
                          : '—'
                      }). Fixing this chapter yields the fastest net score jump.`
                  : lang === 'fa'
                  ? 'با پاسخ به سؤالات جلسات، پرتلفات‌ترین مبحث شما در اینجا مشخص می‌شود.'
                  : 'Answer session questions to automatically pinpoint your bottleneck chapter.'}
              </p>
            </div>
            {studyRoadmap.bottleneck && course && studyRoadmap.bottleneck.courseSlug === course.slug ? (
              <Link className="btn sm rust" style={{ width: '100%' }} href={`/s/${studyRoadmap.bottleneck.id}`}>
                {lang === 'fa' ? 'مرور و اصلاح این جلسه' : 'Review Bottleneck Session'}
              </Link>
            ) : (
              <Link className="btn sm rust" style={{ width: '100%' }} href="/list/wrong">
                {lang === 'fa' ? 'مرور تمام پاسخ‌های غلط' : 'Review All Mistakes'}
              </Link>
            )}
          </div>

          {/* Priority 2: High-Yield & Trap Shield */}
          <div
            style={{
              border: '2px solid var(--bd)',
              background: 'var(--paper)',
              boxShadow: '3px 3px 0 var(--mustard)',
              padding: '.85rem .95rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '.55rem'
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.4rem', marginBottom: '.35rem' }}>
                <span className="tag gold" style={{ fontSize: '.68rem' }}>
                  {lang === 'fa' ? 'اولویت ۲ · پرتکرارها و دام‌ها' : 'PRIORITY 2 · HIGH-YIELD'}
                </span>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.73rem', fontWeight: 800, color: 'var(--tx)' }}>
                  {faNum(activeBundle.repOk, lang)}/{faNum(activeBundle.repTotal, lang)}{' '}
                  {lang === 'fa' ? 'تثبیت‌شده' : 'Mastered'}
                </span>
              </div>
              <div style={{ fontWeight: 800, fontSize: '.9rem', color: 'var(--tx)', marginBottom: '.25rem' }}>
                {lang === 'fa'
                  ? `${faNum(activeBundle.repWrong + activeBundle.repUnseen, 'fa')} سؤال پرتکرار امتحانی نیازمند تثبیت`
                  : `${activeBundle.repWrong + activeBundle.repUnseen} High-Yield Board Qs Need Action`}
              </div>
              <p style={{ fontSize: '.76rem', color: 'var(--muted)', margin: 0, lineHeight: 1.55 }}>
                {lang === 'fa'
                  ? `شامل ${faNum(activeBundle.repWrong, 'fa')} تست پرتکرار که غلط زده‌اید و ${faNum(
                      activeBundle.repUnseen,
                      'fa'
                    )} تست پرتکرار که هنوز ندیده‌اید. این سؤالات بیشترین احتمال تکرار در آزمون بعدی را دارند.`
                  : `Includes ${activeBundle.repWrong} high-yield mistakes and ${activeBundle.repUnseen} unseen 3+ exam questions with the highest board recurrence probability.`}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '.4rem' }}>
              <Link className="btn sm" style={{ flex: 1 }} href="/list/repeated">
                {lang === 'fa' ? 'سؤالات پرتکرار' : 'High-Yield Qs'}
              </Link>
              <Link className="btn sm alt" style={{ flex: 1 }} href="/traps">
                {lang === 'fa' ? 'دام‌های آموزشی' : 'Exam Traps'}
              </Link>
            </div>
          </div>

          {/* Priority 3: Next Coverage Milestone */}
          <div
            style={{
              border: '2px solid var(--bd)',
              background: 'var(--paper)',
              boxShadow: '3px 3px 0 var(--teal)',
              padding: '.85rem .95rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '.55rem'
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.4rem', marginBottom: '.35rem' }}>
                <span className="tag ok" style={{ fontSize: '.68rem' }}>
                  {lang === 'fa' ? 'اولویت ۳ · ایستگاه بعدی پیشروی' : 'PRIORITY 3 · NEXT MILESTONE'}
                </span>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.73rem', fontWeight: 800, color: 'var(--teal)' }}>
                  {faNum(activeBundle.unanswered, lang)} {lang === 'fa' ? 'تست مانده' : 'Qs Left'}
                </span>
              </div>
              <div style={{ fontWeight: 800, fontSize: '.9rem', color: 'var(--tx)', marginBottom: '.25rem' }}>
                {studyRoadmap.nextIncomplete
                  ? studyRoadmap.nextIncomplete.title
                  : lang === 'fa'
                  ? 'تمام جلسات تکمیل شده‌اند!'
                  : 'All sessions completed!'}
              </div>
              <p style={{ fontSize: '.76rem', color: 'var(--muted)', margin: 0, lineHeight: 1.55 }}>
                {studyRoadmap.nextIncomplete
                  ? lang === 'fa'
                    ? `پیشرفت فعلی این جلسه ${faNum(
                        studyRoadmap.nextIncomplete.comp,
                        'fa'
                      )}٪ است و ${faNum(
                        studyRoadmap.nextIncomplete.left,
                        'fa'
                      )} سؤال نزده در آن باقی مانده است.`
                    : `Currently at ${studyRoadmap.nextIncomplete.comp}% completion with ${studyRoadmap.nextIncomplete.left} unanswered questions remaining.`
                  : lang === 'fa'
                  ? 'پوشش سؤالات شما کامل است؛ اکنون بهترین زمان برای آزمون جامع شبیه‌ساز است.'
                  : 'Your coverage is complete; take a full timed exam to lock in retention.'}
              </p>
            </div>
            {studyRoadmap.nextIncomplete && course && studyRoadmap.nextIncomplete.courseSlug === course.slug ? (
              <Link className="btn sm teal" style={{ width: '100%' }} href={`/s/${studyRoadmap.nextIncomplete.id}`}>
                {lang === 'fa' ? 'ادامه مطالعه این جلسه' : 'Continue Session'}
              </Link>
            ) : (
              <Link className="btn sm teal" style={{ width: '100%' }} href="/sessions">
                {lang === 'fa' ? 'مشاهده فهرست جلسات' : 'Open Sessions'}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ROW 3: GROUPED / HORIZONTAL BAR CHART FOR SESSIONS & CHAPTERS */}
      <div className="dash-card" style={{ marginBottom: '1.1rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '.75rem',
            flexWrap: 'wrap',
            marginBottom: '.85rem'
          }}
        >
          <div>
            <h3 style={{ margin: 0, border: 0, padding: 0 }}>
              <Icon name="list" />{' '}
              {lang === 'fa'
                ? `نمودار میله‌ای عملکرد به تفکیک جلسات (${activeBundle.shortName})`
                : `Session-by-Session Bar Chart (${activeBundle.shortName})`}
            </h3>
            <div style={{ fontSize: '.78rem', color: 'var(--muted)', marginTop: '.2rem' }}>
              {lang === 'fa'
                ? 'میله بالایی: درصد تکمیل جلسه · میله پایینی: دقت پاسخگویی · ردیف پایین: تراز خالص (۱/۳-) و تفکیک پاسخ‌ها'
                : 'Top bar: Completion % · Bottom bar: Accuracy % · Footer: Net score (-1/3) & response breakdown'}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '.35rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`chip${sessionFilter === 'all' ? ' on' : ''}`}
              onClick={() => setSessionFilter('all')}
            >
              {lang === 'fa' ? 'همه جلسات' : 'All Sessions'} (
              {faNum(activeBundle.sessions.length, lang)})
            </button>
            <button
              type="button"
              className={`chip${sessionFilter === 'weak' ? ' on' : ''}`}
              onClick={() => setSessionFilter('weak')}
            >
              {lang === 'fa' ? 'نقاط ضعف (<۶۵٪)' : 'Needs Review (<65%)'}
            </button>
            <button
              type="button"
              className={`chip${sessionFilter === 'strong' ? ' on' : ''}`}
              onClick={() => setSessionFilter('strong')}
            >
              {lang === 'fa' ? 'نقاط قوت (≥۶۵٪)' : 'Mastered (≥65%)'}
            </button>
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="empty" style={{ padding: '1.5rem 1rem' }}>
            {lang === 'fa'
              ? 'هیچ جلسه‌ای در این فیلتر قرار ندارد.'
              : 'No sessions match the selected filter.'}
          </div>
        ) : (
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                gap: '.6rem'
              }}
            >
              {/* Start Side Arrow Button (Previous Page) */}
              <button
                type="button"
                aria-label={
                  lang === 'fa'
                    ? `${faNum(SESSIONS_PER_PAGE, 'fa')} جلسه قبلی`
                    : `Previous ${SESSIONS_PER_PAGE} sessions`
                }
                title={
                  lang === 'fa'
                    ? `${faNum(SESSIONS_PER_PAGE, 'fa')} جلسه قبلی`
                    : `Previous ${SESSIONS_PER_PAGE} sessions`
                }
                disabled={totalSessionPages <= 1}
                onClick={() =>
                  setSessionPage(p => (p - 1 + totalSessionPages) % totalSessionPages)
                }
                style={{
                  width: '2.5rem',
                  minHeight: '5.5rem',
                  flexShrink: 0,
                  border: '2px solid var(--bd)',
                  background: totalSessionPages > 1 ? 'var(--paper)' : 'var(--ink-s)',
                  color: totalSessionPages > 1 ? 'var(--tx)' : 'var(--muted)',
                  boxShadow: totalSessionPages > 1 ? '3px 3px 0 var(--sh)' : 'none',
                  cursor: totalSessionPages > 1 ? 'pointer' : 'default',
                  opacity: totalSessionPages > 1 ? 1 : 0.45,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  fontSize: '1.35rem',
                  userSelect: 'none'
                }}
              >
                {lang === 'fa' ? '‹' : '‹'}
              </button>

              {/* Responsive Session Cards Grid (3x2 on wide, 2x2 on medium, 1x2 on mobile; flex-grow eliminates orphan slots) */}
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '.75rem'
                }}
              >
                {pagedSessions.map((s, idx) => {
                  const accVal = s.acc ?? 0;
                  const accColor =
                    s.acc === null
                      ? 'var(--line)'
                      : s.acc >= 70
                      ? 'var(--teal)'
                      : s.acc >= 50
                      ? 'var(--mustard)'
                      : 'var(--rust)';
                  const canOpenDirect = course && s.courseSlug === course.slug;
                  const cardBasis =
                    sessCols === 3
                      ? 'calc(33.333% - 0.5rem)'
                      : sessCols === 2
                      ? 'calc(50% - 0.375rem)'
                      : '100%';

                  return (
                    <div
                      key={`${s.courseSlug}-${s.id}-${idx}`}
                      style={{
                        flex: `1 1 ${cardBasis}`,
                        minWidth: 'min(100%, 15rem)',
                        border: '2px solid var(--bd)',
                        background: 'var(--paper)',
                        padding: '.75rem .85rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '.45rem'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '.5rem'
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          {selectedScope === '__ALL__' && (
                            <span
                              style={{
                                fontSize: '.68rem',
                                fontWeight: 800,
                                color: 'var(--teal)',
                                display: 'block'
                              }}
                            >
                              {s.courseLabel} · {s.eyebrow}
                            </span>
                          )}
                          {canOpenDirect ? (
                            <Link
                              href={`/s/${s.id}`}
                              style={{
                                fontWeight: 800,
                                fontSize: '.86rem',
                                color: 'var(--tx)',
                                display: 'block',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {s.title}
                            </Link>
                          ) : (
                            <strong
                              style={{
                                fontWeight: 800,
                                fontSize: '.86rem',
                                color: 'var(--tx)',
                                display: 'block',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {s.title}
                            </strong>
                          )}
                        </div>
                        <span
                          style={{
                            fontFamily: 'var(--mono)',
                            fontSize: '.74rem',
                            fontWeight: 800,
                            color: 'var(--muted)',
                            flexShrink: 0
                          }}
                        >
                          {faNum(s.ans, lang)}/{faNum(s.total, lang)}
                        </span>
                      </div>

                      {/* Bar 1: Completion */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
                        <span
                          style={{
                            fontSize: '.7rem',
                            fontWeight: 700,
                            color: 'var(--muted)',
                            width: '3.4rem',
                            flexShrink: 0
                          }}
                        >
                          {lang === 'fa' ? 'تکمیل' : 'Done'}
                        </span>
                        <div
                          style={{
                            flex: 1,
                            height: '.55rem',
                            background: 'var(--card)',
                            border: '1.5px solid var(--bd)',
                            overflow: 'hidden'
                          }}
                        >
                          <div
                            style={{
                              width: `${s.comp}%`,
                              height: '100%',
                              background: 'var(--navy)'
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontFamily: 'var(--mono)',
                            fontSize: '.72rem',
                            fontWeight: 800,
                            width: '2.6rem',
                            textAlign: 'end'
                          }}
                        >
                          {faNum(s.comp, lang)}%
                        </span>
                      </div>

                      {/* Bar 2: Accuracy */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
                        <span
                          style={{
                            fontSize: '.7rem',
                            fontWeight: 700,
                            color: 'var(--muted)',
                            width: '3.4rem',
                            flexShrink: 0
                          }}
                        >
                          {lang === 'fa' ? 'دقت' : 'Acc'}
                        </span>
                        <div
                          style={{
                            flex: 1,
                            height: '.55rem',
                            background: 'var(--card)',
                            border: '1.5px solid var(--bd)',
                            overflow: 'hidden'
                          }}
                        >
                          <div
                            style={{
                              width: `${accVal}%`,
                              height: '100%',
                              background: accColor
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontFamily: 'var(--mono)',
                            fontSize: '.72rem',
                            fontWeight: 800,
                            width: '2.6rem',
                            textAlign: 'end',
                            color: s.acc !== null ? 'var(--tx)' : 'var(--muted)'
                          }}
                        >
                          {s.acc !== null ? `${faNum(s.acc, lang)}%` : '—'}
                        </span>
                      </div>

                      {/* Session Diagnostic Micro-Footer */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '.4rem',
                          paddingTop: '.32rem',
                          marginTop: '.1rem',
                          borderTop: '1px dashed var(--line)',
                          fontSize: '.69rem',
                          fontFamily: 'var(--mono)',
                          color: 'var(--muted)'
                        }}
                      >
                        <span>
                          ✓{faNum(s.ok, lang)} · ✗{faNum(s.wr, lang)} · ○{faNum(s.left, lang)}
                        </span>
                        <span style={{ fontWeight: 800, color: s.netAcc !== null && s.netAcc >= 65 ? 'var(--teal)' : 'var(--ink-2)' }}>
                          {lang === 'fa'
                            ? `تراز: ${s.netAcc !== null ? faNum(s.netAcc, 'fa') + '٪' : '—'}`
                            : `Net: ${s.netAcc !== null ? s.netAcc + '%' : '—'}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* End Side Arrow Button (Next Page) */}
              <button
                type="button"
                aria-label={
                  lang === 'fa'
                    ? `${faNum(SESSIONS_PER_PAGE, 'fa')} جلسه بعدی`
                    : `Next ${SESSIONS_PER_PAGE} sessions`
                }
                title={
                  lang === 'fa'
                    ? `${faNum(SESSIONS_PER_PAGE, 'fa')} جلسه بعدی`
                    : `Next ${SESSIONS_PER_PAGE} sessions`
                }
                disabled={totalSessionPages <= 1}
                onClick={() => setSessionPage(p => (p + 1) % totalSessionPages)}
                style={{
                  width: '2.5rem',
                  minHeight: '5.5rem',
                  flexShrink: 0,
                  border: '2px solid var(--bd)',
                  background: totalSessionPages > 1 ? 'var(--paper)' : 'var(--ink-s)',
                  color: totalSessionPages > 1 ? 'var(--tx)' : 'var(--muted)',
                  boxShadow: totalSessionPages > 1 ? '3px 3px 0 var(--sh)' : 'none',
                  cursor: totalSessionPages > 1 ? 'pointer' : 'default',
                  opacity: totalSessionPages > 1 ? 1 : 0.45,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  fontSize: '1.35rem',
                  userSelect: 'none'
                }}
              >
                {lang === 'fa' ? '›' : '›'}
              </button>
            </div>

            {/* Pagination Footer Dots & Counter */}
            {totalSessionPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '.6rem',
                  marginTop: '.75rem',
                  flexWrap: 'wrap'
                }}
              >
                <span style={{ fontSize: '.75rem', fontWeight: 800, color: 'var(--muted)' }}>
                  {lang === 'fa'
                    ? `صفحه ${faNum(safeSessionPage + 1, 'fa')} از ${faNum(
                        totalSessionPages,
                        'fa'
                      )} (${faNum(
                        safeSessionPage * SESSIONS_PER_PAGE + 1,
                        'fa'
                      )} تا ${faNum(
                        Math.min(
                          filteredSessions.length,
                          (safeSessionPage + 1) * SESSIONS_PER_PAGE
                        ),
                        'fa'
                      )} از ${faNum(filteredSessions.length, 'fa')} جلسه)`
                    : `Page ${safeSessionPage + 1} of ${totalSessionPages} (${
                        safeSessionPage * SESSIONS_PER_PAGE + 1
                      }–${Math.min(
                        filteredSessions.length,
                        (safeSessionPage + 1) * SESSIONS_PER_PAGE
                      )} of ${filteredSessions.length} sessions)`}
                </span>
                <div style={{ display: 'inline-flex', gap: '.3rem', alignItems: 'center' }}>
                  {Array.from({ length: totalSessionPages }).map((_, pIdx) => (
                    <button
                      key={pIdx}
                      type="button"
                      aria-label={`Page ${pIdx + 1}`}
                      onClick={() => setSessionPage(pIdx)}
                      style={{
                        width: pIdx === safeSessionPage ? '1.3rem' : '.55rem',
                        height: '.55rem',
                        border: '1.5px solid var(--bd)',
                        background: pIdx === safeSessionPage ? 'var(--teal)' : 'var(--card)',
                        cursor: 'pointer',
                        padding: 0,
                        transition: 'width .15s ease'
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ROW 4: MULTI-COURSE COMPARATIVE BAR CHART (COMPARE ALL COURSES ON ACCOUNT) */}
      {courseBundles.length > 0 && (
        <div className="dash-card" style={{ marginBottom: '1.1rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '.75rem',
              flexWrap: 'wrap',
              marginBottom: '.85rem'
            }}
          >
            <div>
              <h3 style={{ margin: 0, border: 0, padding: 0 }}>
                <Icon name="chart" />{' '}
                {lang === 'fa'
                  ? 'نمودار مقایسه‌ای بین دروس فعال اکانت'
                  : 'Cross-Course Comparative Bar Chart'}
              </h3>
              <div style={{ fontSize: '.78rem', color: 'var(--muted)', marginTop: '.2rem' }}>
                {lang === 'fa'
                  ? 'مقایسه مستقیم درصد تکمیل، دقت پاسخگویی و تراز خالص در تمام دروس شما (با کلیک روی هر درس، تحلیل تخصصی آن در بالا باز می‌شود)'
                  : 'Compare completion, accuracy, and net score across your enrolled courses (click any course to inspect its charts above)'}
              </div>
            </div>
            <button
              type="button"
              className="btn sm alt"
              onClick={() => setSwitchModalOpen(true)}
            >
              {trApp('switchCourse', lang)}
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
            {courseBundles.map(b => {
              const isSelected = selectedScope === b.slug;
              const acc = b.accuracyPct ?? 0;
              const net = b.netScorePct !== null ? Math.max(0, b.netScorePct) : 0;

              return (
                <div
                  key={b.slug}
                  onClick={() => setSelectedScope(b.slug)}
                  style={{
                    border: '2px solid var(--bd)',
                    background: isSelected ? 'var(--mustard-s)' : 'var(--paper)',
                    boxShadow: isSelected ? '3.5px 3.5px 0 var(--sh)' : '2px 2px 0 var(--sh)',
                    padding: '.85rem 1rem',
                    cursor: 'pointer',
                    transition: 'transform .08s, background .12s'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '.6rem',
                      flexWrap: 'wrap',
                      marginBottom: '.55rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '.94rem' }}>{b.title}</strong>
                      {b.isCurrent && (
                        <span className="tag ok" style={{ fontSize: '.7rem' }}>
                          {trApp('dashActiveCourseTag', lang)}
                        </span>
                      )}
                      {isSelected && (
                        <span className="tag gold" style={{ fontSize: '.7rem' }}>
                          {lang === 'fa' ? 'در حال نمایش در نمودارها' : 'Selected in Charts'}
                        </span>
                      )}
                    </div>
                    <span
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: '.78rem',
                        fontWeight: 700,
                        color: 'var(--ink-2)'
                      }}
                    >
                      {faNum(b.answered, lang)}/{faNum(b.totalQ, lang)}{' '}
                      {lang === 'fa' ? 'سؤال' : 'Qs'} · {faNum(b.examsCount, lang)}{' '}
                      {lang === 'fa' ? 'آزمون' : 'Exams'}
                    </span>
                  </div>

                  {/* Triple Comparative Bars */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '.65rem'
                    }}
                  >
                    <div style={{ flex: '1 1 13rem', minWidth: 'min(100%, 12rem)' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '.73rem',
                          fontWeight: 700,
                          marginBottom: '.2rem'
                        }}
                      >
                        <span>{lang === 'fa' ? 'درصد تکمیل بانک سؤال' : 'Completion'}</span>
                        <b style={{ fontFamily: 'var(--mono)' }}>{faNum(b.completionPct, lang)}%</b>
                      </div>
                      <div
                        style={{
                          height: '.6rem',
                          background: 'var(--card)',
                          border: '1.5px solid var(--bd)',
                          overflow: 'hidden'
                        }}
                      >
                        <div
                          style={{
                            width: `${b.completionPct}%`,
                            height: '100%',
                            background: 'var(--navy)'
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ flex: '1 1 13rem', minWidth: 'min(100%, 12rem)' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '.73rem',
                          fontWeight: 700,
                          marginBottom: '.2rem'
                        }}
                      >
                        <span>{lang === 'fa' ? 'درصد صحت پاسخ‌ها' : 'Accuracy'}</span>
                        <b style={{ fontFamily: 'var(--mono)' }}>
                          {b.accuracyPct !== null ? `${faNum(b.accuracyPct, lang)}%` : '—'}
                        </b>
                      </div>
                      <div
                        style={{
                          height: '.6rem',
                          background: 'var(--card)',
                          border: '1.5px solid var(--bd)',
                          overflow: 'hidden'
                        }}
                      >
                        <div
                          style={{
                            width: `${acc}%`,
                            height: '100%',
                            background: 'var(--teal)'
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ flex: '1 1 13rem', minWidth: 'min(100%, 12rem)' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '.73rem',
                          fontWeight: 700,
                          marginBottom: '.2rem'
                        }}
                      >
                        <span>{lang === 'fa' ? 'تراز با نمره منفی (۱/۳-)' : 'Net Score (-1/3)'}</span>
                        <b style={{ fontFamily: 'var(--mono)' }}>
                          {b.netScorePct !== null ? `${faNum(b.netScorePct, lang)}%` : '—'}
                        </b>
                      </div>
                      <div
                        style={{
                          height: '.6rem',
                          background: 'var(--card)',
                          border: '1.5px solid var(--bd)',
                          overflow: 'hidden'
                        }}
                      >
                        <div
                          style={{
                            width: `${net}%`,
                            height: '100%',
                            background: 'var(--mustard)'
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <FooterNote />
    </>
  );
}
