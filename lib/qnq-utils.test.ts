import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCourseSlug,
  normalizePasswordInput,
  getPwChecks,
  validatePasswordClient,
  statsFor,
  scoreOf,
  pct,
  mmss,
  normSearchText
} from './qnq-utils';

test('parseCourseSlug parses 3-part course slugs accurately', () => {
  const res = parseCourseSlug('hematology_aums_en');
  assert.equal(res.slug, 'hematology_aums_en');
  assert.equal(res.courseKey, 'hematology');
  assert.equal(res.courseLabel, 'Hematology');
  assert.equal(res.uniCode, 'AUMS');
  assert.equal(res.langCode, 'en');
  assert.equal(res.langLabel, 'English');
  assert.equal(res.prettyTitle, 'Hematology (AUMS)');

  const faRes = parseCourseSlug({ slug: 'pulmonary_medicine_iums_fa' });
  assert.equal(faRes.courseKey, 'pulmonary_medicine');
  assert.equal(faRes.courseLabel, 'Pulmonary medicine');
  assert.equal(faRes.uniCode, 'IUMS');
  assert.equal(faRes.langCode, 'fa');
  assert.equal(faRes.langLabel, 'فارسی');
});

test('normalizePasswordInput and getPwChecks handle Persian digits and complexity rules', () => {
  const normalized = normalizePasswordInput('Med@۱۴۰۳');
  assert.equal(normalized, 'Med@1403');
  const checks = getPwChecks(normalized);
  assert.equal(checks.len, true);
  assert.equal(checks.upper, true);
  assert.equal(checks.lower, true);
  assert.equal(checks.sym, true);
  assert.equal(validatePasswordClient(normalized, 'en'), null);

  const weakErr = validatePasswordClient('med123', 'en');
  assert.ok(weakErr && weakErr.includes('8+ characters'));
});

test('statsFor and scoreOf compute question progress and exam scores accurately', () => {
  const ids = ['q1', 'q2', 'q3'];
  const answers = {
    q1: { c: 1, ok: true, t: 100, wr: 0 },
    q2: { c: 0, ok: false, t: 200, wr: 1 }
  };
  const st = statsFor(ids, answers);
  assert.equal(st.total, 3);
  assert.equal(st.done, 2);
  assert.equal(st.ok, 1);
  assert.equal(st.no, 1);
  assert.equal(st.left, 1);
  assert.equal(pct(st.done, st.total), 67);

  const byId: any = {
    q1: { id: 'q1', answer: 1 },
    q2: { id: 'q2', answer: 1 },
    q3: { id: 'q3', answer: 2 }
  };
  const score = scoreOf({
    id: 1,
    key: 'midterm',
    title: 'Midterm',
    dur: 65000,
    ans: { q1: 1, q2: 0 },
    order: ['q1', 'q2', 'q3']
  }, byId);
  assert.equal(score.ok, 1);
  assert.equal(score.no, 1);
  assert.equal(score.blank, 1);
  assert.equal(score.tot, 3);
  assert.equal(score.pct, 33);
  assert.equal(mmss(65000, 'en'), '01:05');
  assert.equal(mmss(65000, 'fa'), '۰۱:۰۵');
});

test('normSearchText normalizes Arabic/Persian characters and digits', () => {
  assert.equal(normSearchText('كبد و كليه ۱۲'), 'کبد و کلیه 12');
});
