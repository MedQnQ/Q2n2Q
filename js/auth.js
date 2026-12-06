(function () {
  'use strict';

  let heartbeatTimer = null;
  let lastActivityAt = Date.now();
  let lastPingAt = 0;
  let activityListenersBound = false;
  let lastBroadcastMsg = '';
  let lastLoginBannerMsg = '';
  let cachedCourses = null;
  let currentLoginErr = '';
  let currentAuthMode = 'login'; // 'login' | 'register' | 'select_course'
  let pendingSession = null; // { preAuthToken, username, fullName, allowedCourses, defaultCourse, isGuest }
  let canOfferLoginSelfReset = false;

  // اگر می‌خواهید بدون پنل ادمین هم همیشه یک متن پیش‌فرض در نوار قرمز پایین صفحه لاگین باشد، اینجا بنویسید (در غیر این صورت از پنل ادمین کنترل می‌شود):
  const DEFAULT_PRELOGIN_BANNER = '';

  const PREF_KEY = 'qb_global_prefs:v1';
  const LANG_KEY = 'qb_ui_lang';
  const LANG_COURSE_KEY = 'qb_ui_lang_course';
  const PDIR_KEY = 'qb_page_dir';
  const QDIR_KEY = 'qb_q_dir';
  const QDIR_COURSE_KEY = 'qb_q_dir_course';
  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

  const EYE_OPEN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_CLOSED_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  const STRINGS = {
    en: {
      homeAria: 'Home',
      menuAria: 'Main menu',
      searchLabel: 'Search',
      themeBtnTitle: 'Toggle Light / Dark Mode',
      settingsTitle: 'Settings',
      logoutTitle: 'Logout',
      langBtnLabel: 'فا',
      langBtnTitle: 'تغییر زبان به فارسی',
      noticeBadge: 'NOTICE',
      sessionEnded: 'Your session ended or your account was opened elsewhere.',
      appearance: 'Appearance',
      themeAuto: 'Auto',
      themeLight: 'Light',
      themeDark: 'Dark',
      pageDirHeading: 'Page direction',
      qDirHeading: 'Questions direction',
      dirRtl: 'RTL (Right-to-Left)',
      dirLtr: 'LTR (Left-to-Right)',
      textSize: 'Text size',
      lessons: 'Lessons',
      openLessonsAuto: 'Open lessons automatically after answering',
      backToLogin: '← Back to Login',
      loadingCourses: 'Loading available courses...',
      loginTitle: 'Student Login',
      loginDesc: 'Enter your University ID and password. On the next step, you will choose which course on your account to enter.',
      regTitle: 'Student Registration',
      regDesc: 'First time entering? Complete your student profile, enter your license code, and set a personal password. Your course(s) will be unlocked automatically from your license.',
      selectCourseTitle: 'Select Your Course',
      selectCourseDescUser: 'Choose which course on your account you would like to enter:',
      selectCourseDescGuest: 'Guest Mode: Choose any course below to access 10 fixed sample questions for free:',
      lessonLabel: 'Lesson',
      uniLabel: 'University',
      langLabel: 'Language',
      emptyOpt: 'Empty',
      uniIdLabel: 'University ID Number',
      uniIdPlaceholder: 'e.g. 140211119999',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter your password',
      choosePasswordLabel: 'Choose Password',
      choosePasswordPlaceholder: 'e.g. Med@1403',
      confirmPasswordLabel: 'Confirm Password',
      confirmPasswordPlaceholder: 'Re-enter password',
      pwRulesHint: 'Password must be at least 8 characters and include 1 uppercase letter (A-Z), 1 lowercase letter (a-z), and 1 symbol (e.g. @, #, !, $, _, .).',
      pwRuleLen: '8+ characters',
      pwRuleUpper: 'Uppercase letter (A-Z)',
      pwRuleLower: 'Lowercase letter (a-z)',
      pwRuleSym: 'Symbol (e.g. @ # ! $ _ .)',
      pwRuleMatchOk: 'Passwords match',
      pwRuleMatchBad: 'Passwords do not match',
      pwMissingPrefix: 'Password is missing: ',
      showPassTitle: 'Show password',
      hidePassTitle: 'Hide password',
      fullNameLabel: 'Full Name (First & Last Name)',
      fullNamePlaceholder: 'e.g. Ali Rezaei',
      majorLabel: 'Field of Study / Major',
      majorPlaceholder: 'e.g. Medicine',
      termLabel: 'Semester',
      termPlaceholder: 'e.g. 5',
      referralCodeLabel: 'Referral Code (Optional)',
      referralCodePlaceholder: 'Optional',
      licenseCodeLabel: 'License Code',
      loginContinueBtn: 'Login & Choose Course →',
      enterCourseBtn: 'Enter Selected Course',
      registerOpenBtn: 'Register with License',
      guestModeBtn: 'Guest Mode (10 Free Qs)',
      registerSubmitBtn: 'Register & Choose Course →',
      addLicenseToggleBtn: '+ Add Another Course License Code',
      addLicenseBtn: 'Activate License',
      addLicensePlaceholder: 'XXX-XXXXXX-XXXXXX',
      licenseAddedSuccess: 'License activated! Course added to your account.',
      selfResetLoginBtn: 'Reset Device Lock (Once every 15 days)',
      verifyingBtn: 'Verifying...',
      selectValidCourse: 'Please select a valid course.',
      passMismatchErr: 'Passwords do not match. Please re-enter them carefully.',
      passComplexityErr: 'Password must be at least 8 characters and include at least one uppercase letter (A-Z), one lowercase letter (a-z), and one symbol (e.g. @, #, !, $, _, .).',
      termNumberErr: 'Semester must contain numbers only (e.g. 5).',
      fillRequiredErr: 'Please fill in all required fields.',
      loginFailed: 'Login failed',
      registerFailed: 'Registration failed',
      networkError: 'Network error: Could not connect to server.',
      loadingQuestions: 'Loading course questions...',
      sessionExpired: 'Session expired. Please log in again.',
      errorLoadingQuestions: 'Error loading questions from server.',
      confirmLogout: 'Are you sure you want to log out?',
      switchModalTitle: 'Switch Course',
      switchModalDesc: 'Select the lesson, university, and language you want to switch to.',
      switchCourseBtn: 'Switch Course',
      cancelBtn: 'Cancel',
      courseNotAllowed: 'Your account does not have an active license for this course.'
    },
    fa: {
      homeAria: 'خانه',
      menuAria: 'منوی اصلی',
      searchLabel: 'جستجو',
      themeBtnTitle: 'تغییر حالت روشن / تاریک',
      settingsTitle: 'تنظیمات',
      logoutTitle: 'خروج از حساب',
      langBtnLabel: 'En',
      langBtnTitle: 'Switch to English',
      noticeBadge: 'اطلاعیه',
      sessionEnded: 'نشست شما پایان یافت یا حساب کاربری در دستگاه دیگری باز شد.',
      appearance: 'ظاهر سایت',
      themeAuto: 'خودکار',
      themeLight: 'روشن',
      themeDark: 'تاریک',
      pageDirHeading: 'چیدمان صفحه',
      qDirHeading: 'چیدمان سؤالات',
      dirRtl: 'راست‌چین (RTL)',
      dirLtr: 'چپ‌چین (LTR)',
      textSize: 'اندازه متن',
      lessons: 'درس‌نامه‌ها',
      openLessonsAuto: 'باز شدن خودکار درس‌نامه پس از پاسخگویی',
      backToLogin: '→ بازگشت به صفحه ورود',
      loadingCourses: 'در حال بارگذاری دروس...',
      loginTitle: 'ورود به حساب کاربری',
      loginDesc: 'شماره دانشجویی و رمز عبور خود را وارد کنید. در مرحله بعد، درس مورد نظر خود را از میان دروس فعال اکانتتان انتخاب خواهید کرد.',
      regTitle: 'ثبت‌نام دانشجو (ورود اول با لایسنس)',
      regDesc: 'مشخصات دانشجویی و کد لایسنس خود را وارد کرده و یک رمز عبور امن انتخاب کنید. دروس مربوطه به‌صورت خودکار از روی کد لایسنس به اکانت شما اضافه می‌شوند.',
      selectCourseTitle: 'انتخاب درس',
      selectCourseDescUser: 'درسی که می‌خواهید وارد آن شوید را از میان دروس فعال حساب کاربری خود انتخاب کنید:',
      selectCourseDescGuest: 'حالت مهمان: درس مورد نظر خود را برای دسترسی رایگان به ۱۰ سؤال نمونه انتخاب کنید:',
      lessonLabel: 'درس',
      uniLabel: 'دانشگاه',
      langLabel: 'زبان',
      emptyOpt: 'خالی',
      uniIdLabel: 'شماره دانشجویی (نام کاربری)',
      uniIdPlaceholder: 'مثلاً 140211119999',
      passwordLabel: 'رمز عبور',
      passwordPlaceholder: 'رمز عبور خود را وارد کنید',
      choosePasswordLabel: 'رمز عبور دلخواه',
      choosePasswordPlaceholder: 'مثلاً Med@1403',
      confirmPasswordLabel: 'تکرار رمز عبور',
      confirmPasswordPlaceholder: 'تکرار رمز عبور',
      pwRulesHint: 'رمز عبور باید حداقل ۸ کاراکتر باشد و شامل یک حرف بزرگ انگلیسی (A-Z)، یک حرف کوچک (a-z) و یک علامت (مثل @ # ! $ _ .) باشد.',
      pwRuleLen: 'حداقل ۸ کاراکتر',
      pwRuleUpper: 'حرف بزرگ انگلیسی (A-Z)',
      pwRuleLower: 'حرف کوچک انگلیسی (a-z)',
      pwRuleSym: 'علامت خاص (مثل @ # ! $ _ .)',
      pwRuleMatchOk: 'رمز عبور و تکرار آن یکسان هستند',
      pwRuleMatchBad: 'رمز عبور و تکرار آن یکسان نیستند',
      pwMissingPrefix: 'رمز عبور این مورد را کم دارد: ',
      showPassTitle: 'نمایش رمز عبور',
      hidePassTitle: 'مخفی کردن رمز عبور',
      fullNameLabel: 'نام و نام خانوادگی',
      fullNamePlaceholder: 'مثلاً علی رضایی',
      majorLabel: 'رشته تحصیلی',
      majorPlaceholder: 'مثلاً پزشکی',
      termLabel: 'سمستر',
      termPlaceholder: 'مثلاً 5',
      referralCodeLabel: 'کد معرف (اختیاری)',
      referralCodePlaceholder: 'اختیاری',
      licenseCodeLabel: 'کد لایسنس',
      loginContinueBtn: 'ورود و انتخاب درس ←',
      enterCourseBtn: 'ورود به درس انتخابی',
      registerOpenBtn: 'ثبت‌نام با کد لایسنس',
      guestModeBtn: 'حالت مهمان (۱۰ سؤال رایگان)',
      registerSubmitBtn: 'ثبت‌نام و انتخاب درس ←',
      addLicenseToggleBtn: '+ افزودن کد لایسنس درس جدید به اکانت',
      addLicenseBtn: 'ثبت لایسنس جدید',
      addLicensePlaceholder: 'XXX-XXXXXX-XXXXXX',
      licenseAddedSuccess: 'کد لایسنس با موفقیت فعال شد و درس به حساب شما اضافه گردید.',
      selfResetLoginBtn: 'ریست قفل دستگاه (مجاز هر ۱۵ روز یک‌بار)',
      verifyingBtn: 'در حال بررسی...',
      selectValidCourse: 'لطفاً یک درس معتبر انتخاب کنید.',
      passMismatchErr: 'رمز عبور و تکرار آن یکسان نیستند.',
      passComplexityErr: 'رمز عبور باید حداقل ۸ کاراکتر باشد و شامل حداقل یک حرف بزرگ انگلیسی (A-Z)، یک حرف کوچک (a-z) و یک علامت (مثل @ # ! $ _ .) باشد.',
      termNumberErr: 'فیلد سمستر فقط باید شامل عدد باشد (مثلاً 5).',
      fillRequiredErr: 'لطفاً تمام فیلدهای الزامی را تکمیل کنید.',
      loginFailed: 'ورود ناموفق بود',
      registerFailed: 'ثبت‌نام ناموفق بود',
      networkError: 'خطای شبکه: ارتباط با سرور برقرار نشد.',
      loadingQuestions: 'در حال بارگذاری سؤالات درس...',
      sessionExpired: 'نشست شما منقضی شده است. لطفاً دوباره وارد شوید.',
      errorLoadingQuestions: 'خطا در دریافت سؤالات از سرور.',
      confirmLogout: 'آیا می‌خواهید از حساب کاربری خود خارج شوید؟',
      switchModalTitle: 'تغییر درس',
      switchModalDesc: 'درس، دانشگاه و زبان مورد نظر خود را انتخاب کنید.',
      switchCourseBtn: 'تغییر درس',
      cancelBtn: 'انصراف',
      courseNotAllowed: 'حساب شما مجوز (لایسنس) فعال برای ورود به این درس را ندارد.'
    }
  };

  function getLang() {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'fa' || saved === 'en') return saved;
    return 'en';
  }

  function tr(key) {
    const lang = getLang();
    return (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
  }

  function normalizePasswordInput(pw) {
    return String(pw || '')
      .replace(/[\u200B-\u200F\uFEFF]/g, '')
      .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/[۰-۹]/g, d => FA_DIGITS.indexOf(d))
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  }

  window.QB_NORM_PASSWORD = normalizePasswordInput;

  function getPwChecks(pw) {
    const s = normalizePasswordInput(pw);
    return {
      len: s.length >= 8,
      upper: /[A-Z]/.test(s),
      lower: /[a-z]/.test(s),
      sym: /[^A-Za-z0-9\s]/.test(s)
    };
  }

  function validatePasswordClient(pw) {
    const s = normalizePasswordInput(pw);
    const c = getPwChecks(s);
    const missing = [];
    if (!c.len) missing.push(tr('pwRuleLen'));
    if (!c.upper) missing.push(tr('pwRuleUpper'));
    if (!c.lower) missing.push(tr('pwRuleLower'));
    if (!c.sym) missing.push(tr('pwRuleSym'));
    if (missing.length) {
      return tr('pwMissingPrefix') + missing.join(getLang() === 'fa' ? '، ' : ', ') + '.';
    }
    return null;
  }
  window.QB_VALIDATE_PASSWORD = validatePasswordClient;

  function renderPwChecklistHTML(id, includeMatch) {
    return `
      <div class="pw-checks" id="${id}">
        <div class="pw-chk" data-rule="len"><span class="dot">○</span><span>${tr('pwRuleLen')}</span></div>
        <div class="pw-chk" data-rule="upper"><span class="dot">○</span><span>${tr('pwRuleUpper')}</span></div>
        <div class="pw-chk" data-rule="lower"><span class="dot">○</span><span>${tr('pwRuleLower')}</span></div>
        <div class="pw-chk" data-rule="sym"><span class="dot">○</span><span>${tr('pwRuleSym')}</span></div>
        ${includeMatch ? `<div class="pw-chk pw-match-lbl" data-rule="match" style="display:none"><span class="dot">○</span><span class="match-txt">${tr('pwRuleMatchBad')}</span></div>` : ''}
      </div>
    `;
  }
  window.QB_PW_CHECKLIST_HTML = renderPwChecklistHTML;

  function bindPwChecklist(passId, confirmId, checklistId) {
    const p1 = document.getElementById(passId);
    const p2 = confirmId ? document.getElementById(confirmId) : null;
    const box = document.getElementById(checklistId);
    if (!p1 || !box) return;

    function refresh() {
      const val1 = normalizePasswordInput(p1.value);
      const val2 = p2 ? normalizePasswordInput(p2.value) : '';
      const hasAny = val1.length > 0;
      const c = getPwChecks(val1);

      ['len', 'upper', 'lower', 'sym'].forEach(key => {
        const el = box.querySelector(`[data-rule="${key}"]`);
        if (!el) return;
        const dot = el.querySelector('.dot');
        const pass = !!c[key];
        el.classList.toggle('ok', pass);
        el.classList.toggle('bad', hasAny && !pass);
        if (dot) dot.textContent = pass ? '✓' : (hasAny ? '✗' : '○');
      });

      const mEl = box.querySelector('[data-rule="match"]');
      if (mEl && p2) {
        if (val2.length > 0) {
          const matched = val1.length > 0 && val1 === val2;
          mEl.style.display = 'flex';
          mEl.classList.toggle('ok', matched);
          mEl.classList.toggle('bad', !matched);
          const dot = mEl.querySelector('.dot');
          const txt = mEl.querySelector('.match-txt');
          if (dot) dot.textContent = matched ? '✓' : '✗';
          if (txt) txt.textContent = matched ? tr('pwRuleMatchOk') : tr('pwRuleMatchBad');
        } else {
          mEl.style.display = 'none';
        }
      }
    }

    p1.addEventListener('input', refresh);
    if (p2) p2.addEventListener('input', refresh);
    refresh();
  }
  window.QB_BIND_PW_CHECKLIST = bindPwChecklist;

  function renderPwFieldHTML(id, name, placeholder, autocomplete, isRequired, initialVal) {
    const safeVal = String(initialVal || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `
      <div class="pw-wrap">
        <input id="${id}" ${name ? `name="${name}"` : ''} type="password" value="${safeVal}" ${autocomplete ? `autocomplete="${autocomplete}"` : ''} ${isRequired ? 'required' : ''} placeholder="${placeholder || ''}">
        <button type="button" class="pw-toggle" data-pw-toggle="${id}" title="${tr('showPassTitle')}" aria-label="${tr('showPassTitle')}" aria-pressed="false">${EYE_OPEN_SVG}</button>
      </div>
    `;
  }
  window.QB_PW_FIELD_HTML = renderPwFieldHTML;

  // Global delegated handler for Show/Hide Password eye buttons across auth.js & app.js
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pw-toggle]');
    if (!btn) return;
    e.preventDefault();
    const inputId = btn.getAttribute('data-pw-toggle');
    const inp = inputId ? document.getElementById(inputId) : btn.parentElement.querySelector('input');
    if (!inp) return;
    const isHidden = inp.type === 'password';
    inp.type = isHidden ? 'text' : 'password';
    btn.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
    const lbl = isHidden ? tr('hidePassTitle') : tr('showPassTitle');
    btn.title = lbl;
    btn.setAttribute('aria-label', lbl);
    btn.innerHTML = isHidden ? EYE_CLOSED_SVG : EYE_OPEN_SVG;
  });

  // Global delegated handler to keep numeric-only term inputs strictly numeric (converts Persian/Arabic digits too)
  document.addEventListener('input', (e) => {
    const inp = e.target;
    if (!inp || !inp.hasAttribute('data-numeric-only')) return;
    const norm = String(inp.value || '')
      .replace(/[۰-۹]/g, d => FA_DIGITS.indexOf(d))
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/\D+/g, '');
    if (inp.value !== norm) inp.value = norm;
  });

  function translateServerError(msg) {
    if (!msg || getLang() !== 'fa') return msg;
    const s = String(msg);
    if (/not registered yet/i.test(s)) return 'این شماره دانشجویی هنوز ثبت‌نام نشده است. لطفاً ابتدا روی دکمه «ثبت‌نام با کد لایسنس» بزنید و رمز عبور خود را تعیین کنید.';
    if (/invalid university id or password/i.test(s)) return 'شماره دانشجویی یا رمز عبور اشتباه است.';
    if (/current password is incorrect/i.test(s)) return 'رمز عبور فعلی واردشده اشتباه است.';
    if (/password is missing:/i.test(s)) {
      const miss = [];
      if (/8 characters/i.test(s)) miss.push(tr('pwRuleLen'));
      if (/uppercase/i.test(s)) miss.push(tr('pwRuleUpper'));
      if (/lowercase/i.test(s)) miss.push(tr('pwRuleLower'));
      if (/symbol|special character/i.test(s)) miss.push(tr('pwRuleSym'));
      if (miss.length) return tr('pwMissingPrefix') + miss.join('، ') + '.';
    }
    if (/at least 8 characters|at least 6 characters|uppercase|lowercase|symbol|special character/i.test(s)) return tr('passComplexityErr');
    if (/numbers only/i.test(s)) return tr('termNumberErr');
    if (/invalid license code/i.test(s)) return 'کد لایسنس واردشده نامعتبر است.';
    if (/already registered/i.test(s)) return 'این کد لایسنس قبلاً ثبت شده است. لطفاً از بخش ورود با شماره دانشجویی و رمز عبور خود وارد شوید.';
    if (/reserved for another|already used by another/i.test(s)) return 'این کد لایسنس متعلق به شماره دانشجویی دیگری است یا قبلاً استفاده شده است.';
    if (/does not have an active license|no active course licenses/i.test(s) || /only valid for/i.test(s)) return 'حساب شما مجوز (لایسنس) فعال برای این درس را ندارد.';
    if (/expired/i.test(s)) return 'مهلت اعتبار این کد لایسنس به پایان رسیده است.';
    if (/suspended/i.test(s)) return 'این حساب کاربری یا کد لایسنس مسدود شده است.';
    if (/15 days/i.test(s)) return 'ریست قفل دستگاه فقط هر ۱۵ روز یک‌بار امکان‌پذیر است.';
    if (/locked to .* device|locked to another device/i.test(s)) return 'این حساب روی دستگاه دیگری قفل شده است و امکان اشتراک‌گذاری وجود ندارد.';
    if (/locked for maintenance/i.test(s)) return 'این درس موقتاً برای بروزرسانی قفل است. لطفاً کمی بعد تلاش کنید.';
    if (/too many failed attempts/i.test(s)) return 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً چند دقیقه دیگر تلاش کنید.';
    return s;
  }
  window.QB_TRANSLATE_ERR = translateServerError;

  function fmtNum(n) {
    const s = String(n);
    return getLang() === 'fa' ? s.replace(/\d/g, d => FA_DIGITS[d]) : s;
  }

  function getPageDir() {
    const saved = localStorage.getItem(PDIR_KEY);
    if (saved === 'rtl' || saved === 'ltr') return saved;
    return getLang() === 'fa' ? 'rtl' : 'ltr';
  }

  function getQDir() {
    const saved = localStorage.getItem(QDIR_KEY);
    if (saved === 'rtl' || saved === 'ltr') return saved;
    if (window.QCOURSE && window.QCOURSE.langCode) {
      return window.QCOURSE.langCode === 'fa' ? 'rtl' : 'ltr';
    }
    const activeSlug = localStorage.getItem('qb_active_course');
    if (activeSlug) {
      const parsed = parseCourseSlug(activeSlug);
      return parsed.langCode === 'fa' ? 'rtl' : 'ltr';
    }
    const savedCourseLang = localStorage.getItem('qb_saved_lang');
    return savedCourseLang === 'fa' ? 'rtl' : 'ltr';
  }

  function setPageDir(dir) {
    const clean = dir === 'rtl' ? 'rtl' : 'ltr';
    localStorage.setItem(PDIR_KEY, clean);
    document.documentElement.setAttribute('dir', clean);
    syncSearchVisibility();
  }

  function setQDir(dir) {
    const clean = dir === 'rtl' ? 'rtl' : 'ltr';
    localStorage.setItem(QDIR_KEY, clean);
    document.documentElement.setAttribute('data-qdir', clean);
  }

  function applyLangDOM() {
    const lang = getLang();
    const pdir = getPageDir();
    const qdir = getQDir();
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('dir', pdir);
    document.documentElement.setAttribute('data-qdir', qdir);

    const langBtn = document.getElementById('top-lang-btn');
    if (langBtn) {
      langBtn.textContent = tr('langBtnLabel');
      langBtn.dataset.lbl = lang === 'fa' ? 'en' : 'fa';
      langBtn.title = tr('langBtnTitle');
      langBtn.setAttribute('aria-label', tr('langBtnTitle'));
    }

    const themeBtn = document.getElementById('top-theme-btn');
    if (themeBtn) {
      themeBtn.title = tr('themeBtnTitle');
      themeBtn.setAttribute('aria-label', tr('themeBtnTitle'));
    }

    const setBtn = document.getElementById('top-settings-btn') || document.querySelector('header.top a[href="/settings"]');
    if (setBtn) {
      setBtn.title = tr('settingsTitle');
      setBtn.setAttribute('aria-label', tr('settingsTitle'));
    }

    const logoutBtn = document.getElementById('top-logout-btn');
    if (logoutBtn) {
      logoutBtn.title = tr('logoutTitle');
      logoutBtn.setAttribute('aria-label', tr('logoutTitle'));
    }

    const brand = document.querySelector('.brand');
    if (brand) brand.setAttribute('aria-label', tr('homeAria'));

    const dnav = document.getElementById('dnav');
    if (dnav) dnav.setAttribute('aria-label', tr('menuAria'));
    const bnav = document.getElementById('bnav');
    if (bnav) bnav.setAttribute('aria-label', tr('menuAria'));

    const sqLabel = document.getElementById('sq-label');
    if (sqLabel) sqLabel.textContent = tr('searchLabel');

    const sq = document.getElementById('sq');
    if (sq && sq.placeholder) sq.removeAttribute('placeholder');

    if (document.getElementById('qb-broadcast-bar') && lastBroadcastMsg) {
      renderBroadcastBanner(lastBroadcastMsg);
    }
    if (document.getElementById('qb-login-bottom-bar') && (lastLoginBannerMsg || DEFAULT_PRELOGIN_BANNER)) {
      renderLoginBottomBanner(lastLoginBannerMsg || DEFAULT_PRELOGIN_BANNER);
    }
  }

  function setLang(lang, isManualToggle) {
    const clean = lang === 'fa' ? 'fa' : 'en';
    localStorage.setItem(LANG_KEY, clean);
    localStorage.setItem(PDIR_KEY, clean === 'fa' ? 'rtl' : 'ltr');
    applyLangDOM();

    if (isManualToggle) {
      if (window.QDATA && typeof window.QB_ON_LANG_CHANGE === 'function') {
        window.QB_ON_LANG_CHANGE();
      } else if (!window.QDATA) {
        if (location.pathname === '/settings') {
          showPreAuthSettings();
        } else if (cachedCourses !== null) {
          renderLoginForm(cachedCourses, currentLoginErr);
        }
      }
      if (document.getElementById('qb-switch-modal')) {
        openSwitchCourseModal();
      }
    }
    syncSearchVisibility();
  }

  window.QB_GET_LANG = getLang;
  window.QB_SET_LANG = setLang;
  window.QB_GET_PAGE_DIR = getPageDir;
  window.QB_SET_PAGE_DIR = setPageDir;
  window.QB_GET_Q_DIR = getQDir;
  window.QB_SET_Q_DIR = setQDir;

  function setupLangToggleBtn() {
    const langBtn = document.getElementById('top-lang-btn');
    if (!langBtn || langBtn.dataset.bound === '1') return;
    langBtn.dataset.bound = '1';
    langBtn.addEventListener('click', () => {
      const next = getLang() === 'fa' ? 'en' : 'fa';
      setLang(next, true);
    });
  }

  function setupThemeToggleBtn() {
    const themeBtn = document.getElementById('top-theme-btn');
    if (!themeBtn || themeBtn.dataset.bound === '1') return;
    themeBtn.dataset.bound = '1';
    themeBtn.addEventListener('click', () => {
      const s = loadPrefs();
      const curAttr = document.documentElement.getAttribute('data-theme') || s.theme || 'auto';
      const isDark = curAttr === 'dark' || (curAttr === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches);
      const nextTheme = isDark ? 'light' : 'dark';
      s.theme = nextTheme;
      savePrefs(s);
      applyPrefs(s);
      if (typeof window.QB_ON_THEME_TOGGLE === 'function') {
        window.QB_ON_THEME_TOGGLE(nextTheme);
      } else {
        const rad = document.querySelector(`input[name="theme"][value="${nextTheme}"]`);
        if (rad) rad.checked = true;
      }
    });
  }

  function loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      return { theme: p.theme || 'auto', fs: p.fs || 100, open: !!p.open };
    } catch (e) {
      return { theme: 'auto', fs: 100, open: false };
    }
  }
  function savePrefs(p) {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (e) {}
  }

  let measureSpan = null;
  function getMeasureSpan() {
    if (!measureSpan && document.body) {
      measureSpan = document.createElement('span');
      measureSpan.style.cssText = 'position:fixed;top:-9999px;left:-9999px;visibility:hidden;pointer-events:none;white-space:nowrap;';
      document.body.appendChild(measureSpan);
    }
    return measureSpan;
  }

  function measureTextPx(text, refEl) {
    const sp = getMeasureSpan();
    if (!sp || !refEl) return text.length * 9;
    const cs = getComputedStyle(refEl);
    sp.style.fontFamily = cs.fontFamily;
    sp.style.fontSize = cs.fontSize;
    sp.style.fontWeight = cs.fontWeight;
    sp.style.letterSpacing = cs.letterSpacing;
    sp.textContent = text;
    return Math.ceil(sp.getBoundingClientRect().width);
  }

  function syncSearchVisibility() {
    const sform = document.getElementById('sform');
    const sq = document.getElementById('sq');
    const brand = document.querySelector('.brand');
    const bl = document.getElementById('brand-long');
    const bs = document.getElementById('brand-short');
    const wrap = sform ? sform.parentElement : null;
    if (!sform || !wrap || !brand) return;

    const isLoggedIn = !!window.QDATA;
    sform.style.display = isLoggedIn ? '' : 'none';
    const langBtn = document.getElementById('top-lang-btn');
    if (langBtn) {
      langBtn.style.marginInlineStart = isLoggedIn ? '' : 'auto';
    }
    if (sq && sq.placeholder) sq.removeAttribute('placeholder');

    const rootFs = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const wrapStyle = getComputedStyle(wrap);
    const padX = (parseFloat(wrapStyle.paddingLeft) || 0) + (parseFloat(wrapStyle.paddingRight) || 0);
    const gap = parseFloat(wrapStyle.columnGap || wrapStyle.gap) || (rootFs * 0.45);

    const dnav = document.getElementById('dnav');
    const dnavVisible = !!(dnav && getComputedStyle(dnav).display !== 'none' && dnav.children.length > 0);

    let otherElementsWidth = padX;
    let visibleCount = 0;
    Array.from(wrap.children).forEach(el => {
      if (getComputedStyle(el).display === 'none') return;
      visibleCount++;
      if (el === brand || el === sform) return;
      otherElementsWidth += el.offsetWidth;
    });

    const brandIcon = brand.querySelector('i');
    const brandStyle = getComputedStyle(brand);
    const brandGap = parseFloat(brandStyle.columnGap || brandStyle.gap) || (rootFs * 0.45);
    const brandIconWidth = brandIcon ? (brandIcon.offsetWidth + brandGap) : 0;

    const minSearchBoxWidth = isLoggedIn ? (dnavVisible ? (rootFs * 4.2) : (rootFs * 3.0)) : 0;
    const totalGaps = Math.max(0, visibleCount - 1) * gap;
    const availableForBrandText = wrap.clientWidth - otherElementsWidth - totalGaps - brandIconWidth - minSearchBoxWidth - 6;

    const curPath = location.pathname || '/';
    const isSubPage = !!(window.QDATA && window.QCOURSE && curPath !== '/' && curPath !== '');
    let candidates;
    if (isSubPage) {
      const fullCourseTitle = window.QCOURSE.title || window.QCOURSE.name || 'Course';
      const shortCourseName = window.QCOURSE.name || fullCourseTitle;
      candidates = fullCourseTitle !== shortCourseName
        ? [fullCourseTitle, shortCourseName]
        : [fullCourseTitle];
    } else {
      candidates = [
        'Medical QnQ',
        'QnQ'
      ];
    }

    let chosenBrand = candidates[candidates.length - 1];
    for (let i = 0; i < candidates.length; i++) {
      if (measureTextPx(candidates[i], brand) <= availableForBrandText) {
        chosenBrand = candidates[i];
        break;
      }
    }

    if (bl && bl.textContent !== chosenBrand) bl.textContent = chosenBrand;
    if (bs && bs.textContent !== chosenBrand) bs.textContent = chosenBrand;

    syncLoginSelectWidths();
  }

  function getSelectRequiredWidth(colEl, selEl, rootFs) {
    if (!selEl) return 0;
    const opt = selEl.options && selEl.options[selEl.selectedIndex];
    const text = opt ? opt.text : '';
    const textW = measureTextPx(text, selEl);
    const cs = getComputedStyle(selEl);
    const padBorder = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) +
                      (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0);
    const arrowAllowance = Math.ceil(rootFs * 2.05);
    const selNeed = textW + padBorder + arrowAllowance;
    const lbl = colEl ? colEl.querySelector('label') : null;
    const lblNeed = lbl ? (measureTextPx(lbl.textContent || '', lbl) + 4) : 0;
    return Math.max(selNeed, lblNeed);
  }

  function syncThreePartRow(rowId, colSubjId, colUniId, colLangId, subjId, uniId, langId) {
    const row = document.getElementById(rowId);
    const colSubj = document.getElementById(colSubjId);
    const colUni = document.getElementById(colUniId);
    const colLang = document.getElementById(colLangId);
    const subjEl = document.getElementById(subjId);
    const uniEl = document.getElementById(uniId);
    const langEl = document.getElementById(langId);
    if (!row || !colSubj || !colUni || !colLang || !subjEl || !uniEl || !langEl) return;

    const rootFs = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const rowStyle = getComputedStyle(row);
    const gap = parseFloat(rowStyle.columnGap || rowStyle.gap) || (rootFs * 0.45);
    const availW = row.clientWidth - (2 * gap);
    if (availW <= 0) return;

    const wSubjDef = availW * 0.5;
    const wUniDef = availW * 0.25;
    const wLangDef = availW * 0.25;

    const needSubj = getSelectRequiredWidth(colSubj, subjEl, rootFs);
    const needUni = getSelectRequiredWidth(colUni, uniEl, rootFs);
    const needLang = getSelectRequiredWidth(colLang, langEl, rootFs);

    const othersTruncatedInDefault = (needUni > wUniDef) || (needLang > wLangDef);
    const subjHasSpareSpace = needSubj < wSubjDef;
    const allCanFitCompletely = (needSubj + needUni + needLang) <= availW;

    if (subjHasSpareSpace && othersTruncatedInDefault && allCanFitCompletely) {
      const deficitUni = Math.max(0, needUni - wUniDef);
      const deficitLang = Math.max(0, needLang - wLangDef);
      const spareSubj = wSubjDef - needSubj;

      let wSubj, wUni, wLang;
      if (spareSubj >= deficitUni + deficitLang) {
        wUni = wUniDef + deficitUni;
        wLang = wLangDef + deficitLang;
        wSubj = availW - wUni - wLang;
      } else {
        const extra = availW - (needSubj + needUni + needLang);
        wSubj = needSubj + extra * 0.5;
        wUni = needUni + extra * 0.25;
        wLang = needLang + extra * 0.25;
      }

      colSubj.style.flex = `${wSubj} 1 0%`;
      colUni.style.flex = `${wUni} 1 0%`;
      colLang.style.flex = `${wLang} 1 0%`;
    } else {
      colSubj.style.flex = '2 1 0%';
      colUni.style.flex = '1 1 0%';
      colLang.style.flex = '1 1 0%';
    }
  }

  function syncLoginSelectWidths() {
    syncThreePartRow('qb-3part-row', 'qb-col-subj', 'qb-col-uni', 'qb-col-lang', 'qb-subject', 'qb-uni', 'qb-lang');
    syncThreePartRow('qb-sw-3part-row', 'qb-sw-col-subj', 'qb-sw-col-uni', 'qb-sw-col-lang', 'qb-sw-subject', 'qb-sw-uni', 'qb-sw-lang');
  }
  window.QB_SYNC_SEARCH = syncSearchVisibility;
  window.addEventListener('resize', syncSearchVisibility, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncSearchVisibility).catch(() => {});
  }

  function applyPrefs(p) {
    document.documentElement.setAttribute('data-theme', p.theme);
    document.documentElement.style.setProperty('--fs', (16 * p.fs / 100) + 'px');
    const mc = document.querySelector('meta[name=theme-color]');
    const dark = p.theme === 'dark' || (p.theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches);
    if (mc) mc.content = dark ? '#0f1721' : '#F5F2EA';
    applyLangDOM();
    syncSearchVisibility();
  }
  if (!localStorage.getItem('qb_auth_token')) {
    localStorage.setItem(LANG_KEY, 'en');
    localStorage.setItem(PDIR_KEY, 'ltr');
  }
  setupLangToggleBtn();
  setupThemeToggleBtn();
  applyPrefs(loadPrefs());

  function markUserActivity() {
    lastActivityAt = Date.now();
  }

  function bindActivityListeners(tokenGetter) {
    if (activityListenersBound) return;
    activityListenersBound = true;

    ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(evt => {
      window.addEventListener(evt, markUserActivity, { passive: true });
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        markUserActivity();
        const tk = tokenGetter();
        if (tk && Date.now() - lastPingAt > 60000) {
          sendPing(tk);
        }
      }
    });
  }

  function getDeviceId() {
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
  window.QB_GET_DEVICE_ID = getDeviceId;

  function enableContentProtection() {
    if (document.getElementById('qb-prot-style')) return;
    const style = document.createElement('style');
    style.id = 'qb-prot-style';
    style.textContent = `
      body, .qcard, .qt, .opt, .ansblk {
        -webkit-user-select: none !important;
        -moz-user-select: none !important;
        user-select: none !important;
      }
      input, textarea, select {
        -webkit-user-select: text !important;
        user-select: text !important;
      }
      @media print {
        html, body, #app {
          display: none !important;
          visibility: hidden !important;
        }
      }
    `;
    document.head.appendChild(style);

    try { window.print = function () {}; } catch (e) {}
    document.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('copy', e => e.preventDefault());
    document.addEventListener('cut', e => e.preventDefault());
    document.addEventListener('keydown', e => {
      const k = (e.key || '').toUpperCase();
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && (k === 'P' || e.code === 'KeyP')) ||
        (e.ctrlKey && e.shiftKey && ['I', 'J', 'C'].includes(k)) ||
        (e.metaKey && e.altKey && ['I', 'J', 'C'].includes(k)) ||
        ((e.ctrlKey || e.metaKey) && ['U', 'S', 'C'].includes(k) && !['INPUT', 'TEXTAREA'].includes(e.target.tagName))
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  function renderBroadcastBanner(msg) {
    lastBroadcastMsg = String(msg || '').trim();
    let bar = document.getElementById('qb-broadcast-bar');
    if (!lastBroadcastMsg) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'qb-broadcast-bar';
      bar.style.cssText = [
        'background: #FACC15',
        'color: #0F1720',
        'border-bottom: 2px solid var(--bd, #0F1720)',
        'box-shadow: 0 2px 0 var(--sh, rgba(15,23,32,0.12))',
        'padding: 0.28rem 0.8rem',
        'font-family: inherit',
        'font-weight: 800',
        'font-size: 0.88rem',
        'line-height: 1.25',
        'text-align: center',
        'position: relative',
        'z-index: 9998',
        'display: flex',
        'align-items: center',
        'justify-content: center',
        'gap: 0.55rem',
        'direction: auto'
      ].join(';');
      document.body.prepend(bar);
    }
    const badgeStyle = 'background:#0F1720;color:#FACC15;font-family:var(--mono,monospace);font-size:0.68rem;padding:0.1rem 0.4rem;font-weight:900;letter-spacing:0.04em;flex-shrink:0;line-height:1.1;';
    const safeText = lastBroadcastMsg.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const badge = tr('noticeBadge');
    bar.innerHTML = `
      <span style="${badgeStyle}">${badge}</span>
      <span style="min-width:0;overflow-wrap:break-word;">${safeText}</span>
      <span style="${badgeStyle}">${badge}</span>
    `;
  }

  function renderLoginBottomBanner(msg) {
    lastLoginBannerMsg = String(msg || DEFAULT_PRELOGIN_BANNER || '').trim();
    let bar = document.getElementById('qb-login-bottom-bar');
    if (!lastLoginBannerMsg || window.QDATA) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'qb-login-bottom-bar';
      bar.style.cssText = [
        'background: #EF4444',
        'color: #FFFFFF',
        'border-top: 2px solid var(--bd, #0F1720)',
        'box-shadow: 0 -2px 0 var(--sh, rgba(15,23,32,0.12))',
        'padding: 0.28rem 0.8rem',
        'font-family: inherit',
        'font-weight: 800',
        'font-size: 0.88rem',
        'line-height: 1.25',
        'text-align: center',
        'position: fixed',
        'bottom: 0',
        'left: 0',
        'right: 0',
        'z-index: 9998',
        'display: flex',
        'align-items: center',
        'justify-content: center',
        'gap: 0.55rem',
        'direction: auto'
      ].join(';');
      document.body.appendChild(bar);
    }
    const badgeStyle = 'background:#0F1720;color:#FCA5A5;font-family:var(--mono,monospace);font-size:0.68rem;padding:0.1rem 0.4rem;font-weight:900;letter-spacing:0.04em;flex-shrink:0;line-height:1.1;';
    const safeText = lastLoginBannerMsg.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const badge = tr('noticeBadge');
    bar.innerHTML = `
      <span style="${badgeStyle}">${badge}</span>
      <span style="min-width:0;overflow-wrap:break-word;">${safeText}</span>
      <span style="${badgeStyle}">${badge}</span>
    `;
  }

  function renderWatermark(text) {
    const old = document.getElementById('qb-watermark');
    if (old) old.remove();
    const wm = document.createElement('div');
    wm.id = 'qb-watermark';
    wm.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;display:flex;flex-wrap:wrap;justify-content:center;align-content:center;gap:14px 22px;opacity:0.09;user-select:none;overflow:hidden;direction:ltr;';
    for (let i = 0; i < 64; i++) {
      const s = document.createElement('span');
      s.textContent = text;
      s.style.cssText = 'transform:rotate(-26deg);font-family:var(--mono,monospace);font-size:14px;font-weight:700;padding:10px 14px;color:var(--tx,#0F1720);white-space:nowrap;';
      wm.appendChild(s);
    }
    document.body.appendChild(wm);
  }

  function parseCourseSlug(input) {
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
  window.QB_PARSE_COURSE_SLUG = parseCourseSlug;

  window.QB_LOGOUT = function (msg) {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    localStorage.removeItem('qb_auth_token');
    localStorage.removeItem('qb_active_course');
    localStorage.removeItem('qb_saved_code');
    localStorage.removeItem('qb_is_guest');
    localStorage.removeItem('qb_allowed_courses');
    localStorage.removeItem(LANG_COURSE_KEY);
    localStorage.removeItem(QDIR_COURSE_KEY);
    localStorage.setItem(LANG_KEY, 'en');
    localStorage.setItem(PDIR_KEY, 'ltr');
    window.QDATA = null;
    pendingSession = null;
    currentAuthMode = 'login';
    const wm = document.getElementById('qb-watermark');
    if (wm) wm.remove();
    const swModal = document.getElementById('qb-switch-modal');
    if (swModal) swModal.remove();
    if (msg) sessionStorage.setItem('qb_logout_msg', msg);
    history.replaceState(null, '', '/');
    location.reload();
  };

  function bindThreePartCourseSelector(parsedList, subjEl, uniEl, langEl, preferredSlug, onSlugSelected) {
    if (!subjEl || !uniEl || !langEl) return;
    if (!parsedList.length) {
      subjEl.innerHTML = `<option value="">${tr('emptyOpt')}</option>`;
      uniEl.innerHTML = `<option value="">—</option>`;
      langEl.innerHTML = `<option value="">—</option>`;
      return;
    }

    const prefParsed = preferredSlug ? parseCourseSlug(preferredSlug) : null;
    const savedSubj = (prefParsed && prefParsed.courseKey) || localStorage.getItem('qb_saved_subj') || '';
    const savedUni = (prefParsed && prefParsed.uniCode) || localStorage.getItem('qb_saved_uni') || '';
    const savedLang = (prefParsed && prefParsed.langCode) || localStorage.getItem('qb_saved_lang') || '';

    const uniqueSubjects = [];
    const seenSubj = new Set();
    parsedList.forEach(item => {
      if (!seenSubj.has(item.courseKey)) {
        seenSubj.add(item.courseKey);
        uniqueSubjects.push({ key: item.courseKey, label: item.courseLabel });
      }
    });

    subjEl.innerHTML = uniqueSubjects.map(s => `<option value="${s.key}">${s.label}</option>`).join('');
    if (savedSubj && seenSubj.has(savedSubj)) subjEl.value = savedSubj;

    function updateUnis(preferSaved) {
      const selectedSubj = subjEl.value;
      const matching = parsedList.filter(i => i.courseKey === selectedSubj);
      const seenUni = new Set();
      const unis = [];
      matching.forEach(i => {
        if (!seenUni.has(i.uniCode)) {
          seenUni.add(i.uniCode);
          unis.push(i.uniCode);
        }
      });
      uniEl.innerHTML = unis.map(u => `<option value="${u}">${u}</option>`).join('');
      if (preferSaved && savedUni && seenUni.has(savedUni)) uniEl.value = savedUni;
      updateLangs(preferSaved);
    }

    function updateLangs(preferSaved) {
      const selectedSubj = subjEl.value;
      const selectedUni = uniEl.value;
      const matching = parsedList.filter(i => i.courseKey === selectedSubj && i.uniCode === selectedUni);
      langEl.innerHTML = matching.map(i => `<option value="${i.slug}" data-lang="${i.langCode}">${i.langLabel}</option>`).join('');
      if (preferSaved) {
        if (preferredSlug && Array.from(langEl.options).some(o => o.value === preferredSlug)) {
          langEl.value = preferredSlug;
        } else if (savedLang) {
          const opt = Array.from(langEl.options).find(o => o.dataset.lang === savedLang);
          if (opt) langEl.value = opt.value;
        }
      }
      syncLoginSelectWidths();
      if (typeof onSlugSelected === 'function') onSlugSelected(langEl.value);
    }

    subjEl.onchange = () => updateUnis(false);
    uniEl.onchange = () => updateLangs(false);
    langEl.onchange = () => {
      syncLoginSelectWidths();
      if (typeof onSlugSelected === 'function') onSlugSelected(langEl.value);
    };
    updateUnis(true);
  }

  async function openSwitchCourseModal() {
    let modal = document.getElementById('qb-switch-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'qb-switch-modal';
      modal.style.cssText = 'position:fixed;inset:0;z-index:9995;background:rgba(15,23,32,0.65);display:flex;align-items:center;justify-content:center;padding:1rem;';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div style="width:100%;max-width:26.5rem;background:var(--card);border:2px solid var(--bd);box-shadow:6px 6px 0 var(--sh);padding:1.4rem 1.3rem;">
        <h2 style="font-size:1.3rem;margin-bottom:.35rem;">${tr('switchModalTitle')}</h2>
        <p style="font-size:.85rem;color:var(--muted);margin-bottom:1rem;">${tr('switchModalDesc')}</p>
        <div id="qb-sw-err" class="trap" style="display:none;margin:0 0 .9rem;font-weight:700;"></div>
        <div id="qb-sw-body"><div class="empty" style="padding:1.2rem;">${tr('loadingCourses')}</div></div>
      </div>
    `;

    modal.onclick = (e) => {
      if (e.target === modal) modal.remove();
    };

    const isGuest = localStorage.getItem('qb_is_guest') === '1' || !!(window.QCOURSE && window.QCOURSE.isGuest);
    let courses = [];

    if (!isGuest && window.QB_ALLOWED_COURSES && window.QB_ALLOWED_COURSES.length) {
      courses = window.QB_ALLOWED_COURSES;
    } else {
      try {
        const savedAllowed = JSON.parse(localStorage.getItem('qb_allowed_courses') || 'null');
        if (!isGuest && Array.isArray(savedAllowed) && savedAllowed.length) {
          courses = savedAllowed;
        }
      } catch (e) {}
    }

    if (!courses.length) {
      try {
        const r = await fetch('/api/proxy?action=courses');
        const d = await r.json();
        courses = d.courses || [];
        cachedCourses = courses;
      } catch (e) {
        courses = cachedCourses || [];
      }
    }

    const bodyEl = document.getElementById('qb-sw-body');
    if (!bodyEl) return;

    const parsedList = (courses || []).map(c => parseCourseSlug(c)).filter(p => p.slug);
    const curSlug = (window.QCOURSE && window.QCOURSE.slug) || localStorage.getItem('qb_active_course') || '';

    bodyEl.innerHTML = `
      <form id="qb-sw-form" autocomplete="off">
        <div id="qb-sw-3part-row" style="display:flex;gap:.45rem;align-items:flex-end;margin-bottom:1.1rem;width:100%;">
          <div id="qb-sw-col-subj" style="flex:2 1 0%;min-width:0;">
            <label style="display:block;font-weight:700;font-size:.8rem;margin-bottom:.25rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tr('lessonLabel')}</label>
            <select id="qb-sw-subject" required style="width:100%;height:2.6rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .5rem;font:inherit;font-size:.9rem;font-weight:700;text-overflow:ellipsis;"></select>
          </div>
          <div id="qb-sw-col-uni" style="flex:1 1 0%;min-width:0;">
            <label style="display:block;font-weight:700;font-size:.8rem;margin-bottom:.25rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tr('uniLabel')}</label>
            <select id="qb-sw-uni" required style="width:100%;height:2.6rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .4rem;font:inherit;font-size:.85rem;font-weight:700;text-overflow:ellipsis;"></select>
          </div>
          <div id="qb-sw-col-lang" style="flex:1 1 0%;min-width:0;">
            <label style="display:block;font-weight:700;font-size:.8rem;margin-bottom:.25rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tr('langLabel')}</label>
            <select id="qb-sw-lang" required style="width:100%;height:2.6rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .4rem;font:inherit;font-size:.85rem;font-weight:700;text-overflow:ellipsis;"></select>
          </div>
        </div>
        <div style="display:flex;gap:.6rem;flex-wrap:wrap;">
          <button type="submit" id="qb-sw-submit" class="btn rust" style="flex:1 1 auto;">${tr('switchCourseBtn')}</button>
          <button type="button" id="qb-sw-cancel" class="btn alt">${tr('cancelBtn')}</button>
        </div>
      </form>
    `;

    const subjEl = document.getElementById('qb-sw-subject');
    const uniEl = document.getElementById('qb-sw-uni');
    const langEl = document.getElementById('qb-sw-lang');
    const errEl = document.getElementById('qb-sw-err');
    const cancelBtn = document.getElementById('qb-sw-cancel');
    if (cancelBtn) cancelBtn.onclick = () => modal.remove();

    bindThreePartCourseSelector(parsedList, subjEl, uniEl, langEl, curSlug);
    syncLoginSelectWidths();

    document.getElementById('qb-sw-form').onsubmit = async (e) => {
      e.preventDefault();
      const targetCourse = langEl.value;
      if (!targetCourse) return;
      if (targetCourse === curSlug) {
        modal.remove();
        return;
      }

      const submitBtn = document.getElementById('qb-sw-submit');
      if (errEl) errEl.style.display = 'none';
      submitBtn.disabled = true;
      submitBtn.textContent = tr('verifyingBtn');

      const token = localStorage.getItem('qb_auth_token') || '';
      const username = localStorage.getItem('qb_saved_user') || '';

      try {
        if (!isGuest && typeof window.QB_TRIGGER_SYNC === 'function') {
          try { await window.QB_TRIGGER_SYNC(true); } catch (e) {}
        }
        const res = await fetch('/api/proxy?action=login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify(
            isGuest
              ? { course: targetCourse, guest: true, deviceId: getDeviceId() }
              : { course: targetCourse, username, licenseCode: '__SESSION__', deviceId: getDeviceId() }
          )
        });
        const data = await res.json();
        if (!res.ok) {
          let msg = translateServerError(data.error) || tr('courseNotAllowed');
          if (res.status === 403 || /only valid for|invalid license|does not have an active license/i.test(data.error || '')) {
            msg = tr('courseNotAllowed');
          }
          if (errEl) {
            errEl.textContent = msg;
            errEl.style.display = 'block';
          }
          submitBtn.disabled = false;
          submitBtn.textContent = tr('switchCourseBtn');
          return;
        }

        const selectedLangOpt = langEl.options[langEl.selectedIndex];
        const courseLang = (selectedLangOpt && selectedLangOpt.dataset.lang === 'fa') ? 'fa' : 'en';
        const courseDir = courseLang === 'fa' ? 'rtl' : 'ltr';

        localStorage.setItem('qb_saved_subj', subjEl.value);
        localStorage.setItem('qb_saved_uni', uniEl.value);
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
        if (isGuest || data.guest) localStorage.setItem('qb_is_guest', '1');

        modal.remove();
        history.replaceState(null, '', '/');
        location.reload();
      } catch (err) {
        if (errEl) {
          errEl.textContent = tr('networkError');
          errEl.style.display = 'block';
        }
        submitBtn.disabled = false;
        submitBtn.textContent = tr('switchCourseBtn');
      }
    };
  }
  window.QB_OPEN_SWITCH_COURSE = openSwitchCourseModal;

  async function sendPing(token) {
    lastPingAt = Date.now();
    try {
      if (typeof window.QB_TRIGGER_SYNC === 'function') {
        window.QB_TRIGGER_SYNC(true);
      }
      const res = await fetch('/api/proxy?action=ping', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401 || res.status === 403) {
        window.QB_LOGOUT(tr('sessionEnded'));
        return;
      }
      const data = await res.json();
      if (data && typeof data.broadcast !== 'undefined') {
        renderBroadcastBanner(data.broadcast);
      }
    } catch (e) {}
  }

  function startHeartbeat(token) {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    lastActivityAt = Date.now();
    lastPingAt = Date.now();

    bindActivityListeners(() => localStorage.getItem('qb_auth_token'));

    heartbeatTimer = setInterval(() => {
      if (document.hidden) return;
      if (Date.now() - lastActivityAt > 210000) return;
      sendPing(token);
    }, 180000);
  }

  function showPreAuthSettings() {
    const s = loadPrefs();
    const curPdir = getPageDir();
    const appEl = document.getElementById('app');
    appEl.innerHTML = `
      <h1 class="sechead" style="margin-top:0">${tr('settingsTitle')}</h1>
      <div class="setrow">
        <h3>${tr('appearance')}</h3>
        <div class="seg">
          ${[['auto', tr('themeAuto')], ['light', tr('themeLight')], ['dark', tr('themeDark')]].map(([v, t]) => `<label><input type="radio" name="theme" value="${v}"${s.theme === v ? ' checked' : ''}> ${t}</label>`).join('')}
        </div>
      </div>
      <div class="setrow">
        <h3>${tr('pageDirHeading')}</h3>
        <div class="seg">
          ${[['rtl', tr('dirRtl')], ['ltr', tr('dirLtr')]].map(([v, t]) => `<label><input type="radio" name="pdir" value="${v}"${curPdir === v ? ' checked' : ''}> ${t}</label>`).join('')}
        </div>
      </div>
      <div class="setrow">
        <h3>${tr('textSize')}: <span id="fsv">${fmtNum(s.fs)}%</span></h3>
        <div style="display:inline-flex;align-items:center;border:2px solid var(--bd);background:var(--paper);box-shadow:2px 2px 0 var(--sh)">
          <button type="button" id="fs-dec" style="width:2.2rem;height:2.1rem;border:0;border-inline-end:1.5px solid var(--bd);background:var(--card);color:var(--tx);font-weight:900;font-size:1.1rem;cursor:pointer">−</button>
          <button type="button" id="fs-rst" style="min-width:3.8rem;height:2.1rem;padding:0 .55rem;border:0;background:var(--paper);color:var(--tx);font-family:var(--mono);font-weight:800;font-size:.86rem;cursor:pointer">${fmtNum(s.fs)}%</button>
          <button type="button" id="fs-inc" style="width:2.2rem;height:2.1rem;border:0;border-inline-start:1.5px solid var(--bd);background:var(--card);color:var(--tx);font-weight:900;font-size:1.1rem;cursor:pointer">+</button>
        </div>
      </div>
      <div style="margin-top:1.2rem;margin-bottom:2.5rem;">
        <a href="/" class="btn teal" data-preauth-back="1">${tr('backToLogin')}</a>
      </div>
    `;

    appEl.querySelectorAll('input[name="theme"]').forEach(r => {
      r.addEventListener('change', e => {
        s.theme = e.target.value;
        savePrefs(s);
        applyPrefs(s);
      });
    });
    appEl.querySelectorAll('input[name="pdir"]').forEach(r => {
      r.addEventListener('change', e => {
        setPageDir(e.target.value);
      });
    });
    const updateFsVal = nextFs => {
      s.fs = Math.max(85, Math.min(140, nextFs));
      const fsvEl = document.getElementById('fsv');
      const rstEl = document.getElementById('fs-rst');
      if (fsvEl) fsvEl.textContent = fmtNum(s.fs) + '%';
      if (rstEl) rstEl.textContent = fmtNum(s.fs) + '%';
      savePrefs(s);
      applyPrefs(s);
    };
    const decBtn = document.getElementById('fs-dec');
    const incBtn = document.getElementById('fs-inc');
    const rstBtn = document.getElementById('fs-rst');
    if (decBtn) decBtn.addEventListener('click', () => updateFsVal((s.fs || 100) - 5));
    if (incBtn) incBtn.addEventListener('click', () => updateFsVal((s.fs || 100) + 5));
    if (rstBtn) rstBtn.addEventListener('click', () => updateFsVal(100));
  }

  let preAuthListenerAdded = false;
  function setupPreAuthNavigation() {
    document.querySelectorAll('a[href^="#/"]').forEach(a => {
      const clean = a.getAttribute('href').slice(1);
      a.setAttribute('href', clean);
    });

    if (preAuthListenerAdded) return;
    preAuthListenerAdded = true;

    document.addEventListener('click', e => {
      if (window.QDATA) return;
      const a = e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      const path = href.startsWith('#/') ? href.slice(1) : href;
      if (path === '/settings') {
        e.preventDefault();
        history.pushState(null, '', '/settings');
        showPreAuthSettings();
      } else if (path === '/' || a.dataset.preauthBack) {
        e.preventDefault();
        history.pushState(null, '', '/');
        showLogin();
      }
    });

    window.addEventListener('popstate', () => {
      if (window.QDATA) return;
      if (location.pathname === '/settings') showPreAuthSettings();
      else showLogin();
    });
  }

  function renderLoginForm(courses, errMsg) {
    currentLoginErr = errMsg ? translateServerError(errMsg) : '';
    const appEl = document.getElementById('app');
    const prevUserEl = document.getElementById('qb-user');
    const prevFullNameEl = document.getElementById('qb-reg-fullname');
    const prevMajorEl = document.getElementById('qb-reg-major');
    const prevTermEl = document.getElementById('qb-reg-term');
    const prevRefEl = document.getElementById('qb-reg-ref');
    const prevCodeEl = document.getElementById('qb-code');
    const prevRegPassEl = document.getElementById('qb-reg-pass');
    const prevRegPass2El = document.getElementById('qb-reg-pass2');

    const savedUser = prevUserEl ? prevUserEl.value : (localStorage.getItem('qb_saved_user') || '');
    const savedFullName = prevFullNameEl ? prevFullNameEl.value : (localStorage.getItem('qb_saved_fullname') || '');
    const savedMajor = prevMajorEl ? prevMajorEl.value : (localStorage.getItem('qb_saved_major') || '');
    const savedTerm = prevTermEl ? prevTermEl.value : (localStorage.getItem('qb_saved_term') || '');
    const savedRef = prevRefEl ? prevRefEl.value : '';
    const savedCode = prevCodeEl ? prevCodeEl.value : '';
    const savedRegPass = prevRegPassEl ? prevRegPassEl.value : '';
    const savedRegPass2 = prevRegPass2El ? prevRegPass2El.value : '';

    const inputStyleLtr = 'width:100%;height:2.6rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .8rem;font:inherit;margin-bottom:.85rem;direction:ltr;text-align:left;';
    const inputStyleAuto = 'width:100%;height:2.6rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .8rem;font:inherit;margin-bottom:.85rem;direction:auto;';
    const labelStyle = 'display:block;font-weight:700;font-size:.83rem;margin-bottom:.22rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

    // ================= 1. COURSE SELECTION SCREEN (After Login / After Registration / Guest Mode) =================
    if (currentAuthMode === 'select_course' && pendingSession) {
      const isGuest = !!pendingSession.isGuest;
      const availCourses = (pendingSession.allowedCourses && pendingSession.allowedCourses.length)
        ? pendingSession.allowedCourses
        : (isGuest ? (courses || []) : []);
      const parsedList = availCourses.map(c => parseCourseSlug(c)).filter(p => p.slug);
      const firstSlug = parsedList[0] ? parsedList[0].slug : '';
      const prefCourse = pendingSession.defaultCourse || localStorage.getItem('qb_active_course') || firstSlug || '';

      const userBadge = isGuest
        ? 'MEDICAL QnQ · GUEST MODE (10 FREE QS)'
        : `MEDICAL QnQ · ID: ${(pendingSession.username || '').toUpperCase()}`;

      const emptyHtml = !parsedList.length
        ? `<div class="empty" style="margin:.8rem 0;">${tr('courseNotAllowed')}</div>`
        : '';

      const addLicenseHtml = !isGuest ? `
        <details style="margin-top:1rem;border-top:2px dashed var(--line);padding-top:.8rem;">
          <summary style="cursor:pointer;font-weight:800;font-size:.84rem;color:var(--teal);">${tr('addLicenseToggleBtn')}</summary>
          <div style="display:flex;gap:.5rem;margin-top:.6rem;flex-wrap:wrap;">
            <input id="qb-redeem-code" type="text" placeholder="${tr('addLicensePlaceholder')}" style="flex:1;min-width:11rem;height:2.45rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .7rem;font-family:var(--mono);direction:ltr;text-align:left;">
            <button type="button" id="qb-redeem-btn" class="btn sm teal">${tr('addLicenseBtn')}</button>
          </div>
        </details>
      ` : '';

      appEl.innerHTML = `
        <div style="max-width:28rem;margin:1.8rem auto 3.5rem;background:var(--card);border:2px solid var(--bd);box-shadow:6px 6px 0 var(--sh);padding:1.6rem 1.4rem;">
          <span class="eyebrow" style="background:#FFFFFF;color:#0F1720;border:2px solid #0F1720;padding:.2rem .55rem;display:inline-block;font-weight:800;margin-bottom:.6rem;direction:ltr;">${userBadge}</span>
          <h1 style="font-size:1.48rem;margin-bottom:.35rem;">${tr('selectCourseTitle')}</h1>
          <p style="font-size:.85rem;color:var(--muted);margin-bottom:1.1rem;">${isGuest ? tr('selectCourseDescGuest') : tr('selectCourseDescUser')}</p>
          ${currentLoginErr ? `<div class="trap" style="margin:0 0 1rem;font-weight:700;">${currentLoginErr}</div>` : ''}
          <form id="qb-select-course-form" autocomplete="off">
            <div id="qb-3part-row" style="display:flex;gap:.45rem;align-items:flex-end;margin-bottom:1.1rem;width:100%;">
              <div id="qb-col-subj" style="flex:2 1 0%;min-width:0;">
                <label style="display:block;font-weight:700;font-size:.8rem;margin-bottom:.25rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tr('lessonLabel')}</label>
                <select id="qb-subject" required style="width:100%;height:2.6rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .5rem;font:inherit;font-size:.9rem;font-weight:700;text-overflow:ellipsis;"></select>
              </div>
              <div id="qb-col-uni" style="flex:1 1 0%;min-width:0;">
                <label style="display:block;font-weight:700;font-size:.8rem;margin-bottom:.25rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tr('uniLabel')}</label>
                <select id="qb-uni" required style="width:100%;height:2.6rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .4rem;font:inherit;font-size:.85rem;font-weight:700;text-overflow:ellipsis;"></select>
              </div>
              <div id="qb-col-lang" style="flex:1 1 0%;min-width:0;">
                <label style="display:block;font-weight:700;font-size:.8rem;margin-bottom:.25rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tr('langLabel')}</label>
                <select id="qb-lang" required style="width:100%;height:2.6rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .4rem;font:inherit;font-size:.85rem;font-weight:700;text-overflow:ellipsis;"></select>
              </div>
            </div>
            ${emptyHtml}
            <button type="submit" id="qb-enter-course-btn" class="btn teal" style="width:100%;justify-content:center;" ${parsedList.length ? '' : 'disabled'}>${tr('enterCourseBtn')}</button>
            <button type="button" id="qb-back-login-btn" class="btn alt" style="width:100%;justify-content:center;margin-top:.55rem;">${tr('backToLogin')}</button>
          </form>
          ${addLicenseHtml}
        </div>
      `;

      const subjEl = document.getElementById('qb-subject');
      const uniEl = document.getElementById('qb-uni');
      const langEl = document.getElementById('qb-lang');

      bindThreePartCourseSelector(parsedList, subjEl, uniEl, langEl, prefCourse);
      syncLoginSelectWidths();

      const backBtn = document.getElementById('qb-back-login-btn');
      if (backBtn) {
        backBtn.onclick = () => {
          pendingSession = null;
          currentAuthMode = 'login';
          renderLoginForm(courses, '');
        };
      }

      const redeemInp = document.getElementById('qb-redeem-code');
      const redeemBtn = document.getElementById('qb-redeem-btn');
      if (redeemInp) {
        redeemInp.addEventListener('input', () => {
          const cl = redeemInp.value.replace(/\s+/g, '').toUpperCase();
          if (redeemInp.value !== cl) redeemInp.value = cl;
        });
      }
      if (redeemBtn && redeemInp) {
        redeemBtn.onclick = async () => {
          const code = redeemInp.value.replace(/\s+/g, '').toUpperCase();
          if (!code) return;
          redeemBtn.disabled = true;
          redeemBtn.textContent = tr('verifyingBtn');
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
              redeemBtn.disabled = false;
              redeemBtn.textContent = tr('addLicenseBtn');
              return renderLoginForm(courses, data.error || tr('registerFailed'));
            }
            if (Array.isArray(data.allowedCourses)) {
              pendingSession.allowedCourses = data.allowedCourses;
              if (data.addedCourse && data.addedCourse !== 'all') {
                pendingSession.defaultCourse = data.addedCourse;
              }
            }
            renderLoginForm(courses, '');
          } catch (e) {
            redeemBtn.disabled = false;
            redeemBtn.textContent = tr('addLicenseBtn');
            renderLoginForm(courses, tr('networkError'));
          }
        };
      }

      const selForm = document.getElementById('qb-select-course-form');
      if (selForm) {
        selForm.onsubmit = async (e) => {
          e.preventDefault();
          const chosenCourse = langEl.value;
          if (!chosenCourse) return renderLoginForm(courses, tr('selectValidCourse'));
          const enterBtn = document.getElementById('qb-enter-course-btn');
          enterBtn.disabled = true;
          enterBtn.textContent = tr('verifyingBtn');

          try {
            const res = await fetch('/api/proxy?action=login', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(pendingSession.preAuthToken ? { Authorization: `Bearer ${pendingSession.preAuthToken}` } : {})
              },
              body: JSON.stringify(
                isGuest
                  ? { course: chosenCourse, guest: true, deviceId: getDeviceId() }
                  : { course: chosenCourse, username: pendingSession.username, licenseCode: '__SESSION__', deviceId: getDeviceId() }
              )
            });
            const data = await res.json();
            if (!res.ok) return renderLoginForm(courses, data.error || tr('loginFailed'));

            const selectedLangOpt = langEl.options[langEl.selectedIndex];
            const courseLang = (selectedLangOpt && selectedLangOpt.dataset.lang === 'fa') ? 'fa' : 'en';
            const courseDir = courseLang === 'fa' ? 'rtl' : 'ltr';

            localStorage.setItem('qb_saved_subj', subjEl.value);
            localStorage.setItem('qb_saved_uni', uniEl.value);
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

            pendingSession = null;
            history.replaceState(null, '', '/');
            boot();
          } catch (err) {
            renderLoginForm(courses, tr('networkError'));
          }
        };
      }
      return;
    }

    // ================= 2. LOGIN FORM (Default First Screen — Only University ID + Password) =================
    if (currentAuthMode !== 'register') {
      appEl.innerHTML = `
        <div style="max-width:26.5rem;margin:2.2rem auto 3.5rem;background:var(--card);border:2px solid var(--bd);box-shadow:6px 6px 0 var(--sh);padding:1.6rem 1.4rem;">
          <span class="eyebrow" style="background:#FFFFFF;color:#0F1720;border:2px solid #0F1720;padding:.2rem .55rem;display:inline-block;font-weight:800;margin-bottom:.6rem;direction:ltr;">MEDICAL QnQ · QUESTIONS &amp; QUIZZES</span>
          <h1 style="font-size:1.5rem;margin-bottom:.4rem;">${tr('loginTitle')}</h1>
          <p style="font-size:.85rem;color:var(--muted);margin-bottom:1.1rem;">${tr('loginDesc')}</p>
          ${currentLoginErr ? `<div class="trap" style="margin:0 0 1rem;font-weight:700;">${currentLoginErr}${canOfferLoginSelfReset ? `<div style="margin-top:.55rem;"><button type="button" id="qb-self-reset-login-btn" class="btn sm teal" style="width:100%;justify-content:center;">${tr('selfResetLoginBtn')}</button></div>` : ''}</div>` : ''}
          <form id="qb-login-form" autocomplete="on">
            <label style="${labelStyle}">${tr('uniIdLabel')}</label>
            <input id="qb-user" name="username" type="text" autocomplete="username" required value="${savedUser}" placeholder="${tr('uniIdPlaceholder')}" style="${inputStyleLtr}">
            <label style="${labelStyle}">${tr('passwordLabel')}</label>
            ${renderPwFieldHTML('qb-pass', 'password', tr('passwordPlaceholder'), 'current-password', true)}
            <button type="submit" id="qb-btn" class="btn teal" style="width:100%;justify-content:center;margin-top:.2rem;">${tr('loginContinueBtn')}</button>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:.55rem;margin-top:.65rem;">
              <button type="button" id="qb-open-register-btn" class="btn rust" style="width:100%;justify-content:center;font-size:.83rem;padding:.52rem .5rem;">${tr('registerOpenBtn')}</button>
              <button type="button" id="qb-guest-login-btn" class="btn alt" style="width:100%;justify-content:center;font-size:.83rem;padding:.52rem .5rem;">${tr('guestModeBtn')}</button>
            </div>
          </form>
        </div>
      `;

      const openRegBtn = document.getElementById('qb-open-register-btn');
      if (openRegBtn) {
        openRegBtn.onclick = () => {
          canOfferLoginSelfReset = false;
          currentAuthMode = 'register';
          renderLoginForm(courses, '');
        };
      }

      const guestBtn = document.getElementById('qb-guest-login-btn');
      if (guestBtn) {
        guestBtn.onclick = () => {
          canOfferLoginSelfReset = false;
          pendingSession = {
            isGuest: true,
            allowedCourses: courses || []
          };
          currentAuthMode = 'select_course';
          renderLoginForm(courses, '');
        };
      }

      const loginForm = document.getElementById('qb-login-form');
      async function submitLoginRequest(useSelfReset) {
        const username = document.getElementById('qb-user').value.trim();
        const password = normalizePasswordInput(document.getElementById('qb-pass').value);
        const btn = document.getElementById('qb-btn');
        localStorage.setItem('qb_saved_user', username);
        canOfferLoginSelfReset = false;
        btn.disabled = true;
        btn.textContent = tr('verifyingBtn');

        try {
          const res = await fetch('/api/proxy?action=login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username,
              password,
              selfResetDevice: !!useSelfReset,
              deviceId: getDeviceId()
            })
          });
          const data = await res.json();
          if (!res.ok) {
            canOfferLoginSelfReset = !!(data && data.deviceLocked && data.canSelfReset);
            return renderLoginForm(courses, data.error || tr('loginFailed'));
          }

          if (data.step === 'select_course' || Array.isArray(data.allowedCourses)) {
            pendingSession = {
              isGuest: false,
              preAuthToken: data.preAuthToken || data.token || '',
              username: data.username || username,
              fullName: data.fullName || '',
              allowedCourses: data.allowedCourses || courses || []
            };
            currentAuthMode = 'select_course';
            return renderLoginForm(courses, '');
          }

          // Fallback if server directly returned a course token
          localStorage.removeItem('qb_is_guest');
          localStorage.setItem('qb_auth_token', data.token);
          localStorage.setItem('qb_active_course', data.course);
          history.replaceState(null, '', '/');
          boot();
        } catch (err) {
          renderLoginForm(courses, tr('networkError'));
        }
      }

      if (loginForm) {
        loginForm.onsubmit = (e) => {
          e.preventDefault();
          submitLoginRequest(false);
        };
      }

      const selfResetBtn = document.getElementById('qb-self-reset-login-btn');
      if (selfResetBtn) {
        selfResetBtn.onclick = () => submitLoginRequest(true);
      }
      return;
    }

    // ================= 3. REGISTRATION FORM (No Course Selector — License Defines Courses, Numeric Semester, Eye Toggle) =================
    appEl.innerHTML = `
      <div style="max-width:29rem;margin:1.6rem auto 3.5rem;background:var(--card);border:2px solid var(--bd);box-shadow:6px 6px 0 var(--sh);padding:1.6rem 1.4rem;">
        <span class="eyebrow" style="background:#FFFFFF;color:#0F1720;border:2px solid #0F1720;padding:.2rem .55rem;display:inline-block;font-weight:800;margin-bottom:.6rem;direction:ltr;">MEDICAL QnQ · REGISTRATION</span>
        <h1 style="font-size:1.45rem;margin-bottom:.35rem;">${tr('regTitle')}</h1>
        <p style="font-size:.84rem;color:var(--muted);margin-bottom:1rem;">${tr('regDesc')}</p>
        ${currentLoginErr ? `<div class="trap" style="margin:0 0 1rem;font-weight:700;">${currentLoginErr}</div>` : ''}
        <form id="qb-register-form" autocomplete="off">
          <label style="${labelStyle}">${tr('uniIdLabel')}</label>
          <input id="qb-user" type="text" required value="${savedUser}" placeholder="${tr('uniIdPlaceholder')}" style="${inputStyleLtr}">

          <label style="${labelStyle}">${tr('fullNameLabel')}</label>
          <input id="qb-reg-fullname" type="text" required value="${savedFullName}" placeholder="${tr('fullNamePlaceholder')}" style="${inputStyleAuto}">

          <div class="form-row-2" style="margin-bottom:.85rem;">
            <div style="min-width:0;">
              <label style="${labelStyle}">${tr('majorLabel')}</label>
              <input id="qb-reg-major" type="text" required value="${savedMajor}" placeholder="${tr('majorPlaceholder')}" style="${inputStyleAuto}margin-bottom:0;">
            </div>
            <div style="min-width:0;">
              <label style="${labelStyle}">${tr('termLabel')}</label>
              <input id="qb-reg-term" type="text" inputmode="numeric" pattern="[0-9]*" data-numeric-only="1" required value="${savedTerm.replace(/\D+/g, '')}" placeholder="${tr('termPlaceholder')}" style="${inputStyleLtr}margin-bottom:0;">
            </div>
          </div>

          <label style="${labelStyle}">${tr('licenseCodeLabel')}</label>
          <input id="qb-code" type="text" required value="${savedCode}" placeholder="XXX-XXXXXX-XXXXXX" style="width:100%;height:2.6rem;border:2px solid var(--bd);background:var(--paper);color:var(--tx);padding:0 .8rem;font-family:var(--mono);margin-bottom:.85rem;direction:ltr;text-align:left;">

          <div class="form-row-2" style="margin-bottom:.4rem;">
            <div style="min-width:0;">
              <label style="${labelStyle}">${tr('choosePasswordLabel')}</label>
              ${renderPwFieldHTML('qb-reg-pass', '', tr('choosePasswordPlaceholder'), 'new-password', true, savedRegPass)}
            </div>
            <div style="min-width:0;">
              <label style="${labelStyle}">${tr('confirmPasswordLabel')}</label>
              ${renderPwFieldHTML('qb-reg-pass2', '', tr('confirmPasswordPlaceholder'), 'new-password', true, savedRegPass2)}
            </div>
          </div>
          ${renderPwChecklistHTML('qb-reg-pwchecks', true)}

          <label style="${labelStyle}">${tr('referralCodeLabel')}</label>
          <input id="qb-reg-ref" type="text" value="${savedRef}" placeholder="${tr('referralCodePlaceholder')}" style="${inputStyleLtr}margin-bottom:1.1rem;">

          <button type="submit" id="qb-reg-btn" class="btn teal" style="width:100%;justify-content:center;">${tr('registerSubmitBtn')}</button>
          <button type="button" id="qb-back-login-btn" class="btn alt" style="width:100%;justify-content:center;margin-top:.55rem;">${tr('backToLogin')}</button>
        </form>
      </div>
    `;

    bindPwChecklist('qb-reg-pass', 'qb-reg-pass2', 'qb-reg-pwchecks');

    const codeInput = document.getElementById('qb-code');
    if (codeInput) {
      codeInput.addEventListener('input', () => {
        const cleaned = codeInput.value.replace(/\s+/g, '').toUpperCase();
        if (codeInput.value !== cleaned) codeInput.value = cleaned;
      });
    }

    const backLoginBtn = document.getElementById('qb-back-login-btn');
    if (backLoginBtn) {
      backLoginBtn.onclick = () => {
        currentAuthMode = 'login';
        renderLoginForm(courses, '');
      };
    }

    const regForm = document.getElementById('qb-register-form');
    if (regForm) {
      regForm.onsubmit = async (e) => {
        e.preventDefault();
        const username = document.getElementById('qb-user').value.trim();
        const fullName = document.getElementById('qb-reg-fullname').value.trim();
        const major = document.getElementById('qb-reg-major').value.trim();
        const term = document.getElementById('qb-reg-term').value.replace(/\D+/g, '').trim();
        const referralCode = document.getElementById('qb-reg-ref').value.trim();
        const licenseCode = codeInput.value.replace(/\s+/g, '').toUpperCase();
        const pass1 = normalizePasswordInput(document.getElementById('qb-reg-pass').value);
        const pass2 = normalizePasswordInput(document.getElementById('qb-reg-pass2').value);
        const btn = document.getElementById('qb-reg-btn');

        if (!username || !fullName || !major || !term || !licenseCode || !pass1) {
          return renderLoginForm(courses, tr('fillRequiredErr'));
        }
        if (!/^\d+$/.test(term)) {
          return renderLoginForm(courses, tr('termNumberErr'));
        }
        const pwErr = validatePasswordClient(pass1);
        if (pwErr) {
          return renderLoginForm(courses, pwErr);
        }
        if (pass1 !== pass2) {
          return renderLoginForm(courses, tr('passMismatchErr'));
        }

        localStorage.setItem('qb_saved_user', username);
        localStorage.setItem('qb_uni_id', username);
        localStorage.setItem('qb_saved_fullname', fullName);
        localStorage.setItem('qb_saved_major', major);
        localStorage.setItem('qb_saved_term', term);

        btn.disabled = true;
        btn.textContent = tr('verifyingBtn');

        try {
          const res = await fetch('/api/proxy?action=register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mode: 'register',
              username,
              fullName,
              major,
              term,
              referralCode,
              licenseCode,
              password: pass1,
              deviceId: getDeviceId()
            })
          });
          const data = await res.json();
          if (!res.ok) return renderLoginForm(courses, data.error || tr('registerFailed'));

          localStorage.setItem('qb_saved_code', licenseCode);
          pendingSession = {
            isGuest: false,
            preAuthToken: data.preAuthToken || data.token || '',
            username: data.username || username,
            fullName: data.fullName || fullName,
            allowedCourses: data.allowedCourses || courses || [],
            defaultCourse: data.defaultCourse || null
          };
          currentAuthMode = 'select_course';
          renderLoginForm(courses, '');
        } catch (err) {
          renderLoginForm(courses, tr('networkError'));
        }
      };
    }
  }

  async function showLogin(errMsg) {
    setupPreAuthNavigation();
    setupLangToggleBtn();
    setupThemeToggleBtn();
    applyLangDOM();
    if (location.hash.startsWith('#/')) {
      history.replaceState(null, '', location.hash.slice(1));
    }

    if (heartbeatTimer) clearInterval(heartbeatTimer);
    const savedMsg = sessionStorage.getItem('qb_logout_msg');
    if (savedMsg && !errMsg) errMsg = savedMsg;
    sessionStorage.removeItem('qb_logout_msg');

    const appEl = document.getElementById('app');
    const dnav = document.getElementById('dnav');
    const bnav = document.getElementById('bnav');
    const logoutBtn = document.getElementById('top-logout-btn');
    const syncBtn = document.getElementById('top-sync-btn');
    if (dnav) dnav.innerHTML = '';
    if (bnav) bnav.innerHTML = '';
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (syncBtn) syncBtn.style.display = 'none';
    syncSearchVisibility();

    if (DEFAULT_PRELOGIN_BANNER) {
      renderLoginBottomBanner(DEFAULT_PRELOGIN_BANNER);
    }

    if (location.pathname === '/settings' && !errMsg) {
      showPreAuthSettings();
      try {
        const r = await fetch('/api/proxy?action=courses');
        const d = await r.json();
        cachedCourses = d.courses || [];
        if (typeof d.broadcast !== 'undefined') renderBroadcastBanner(d.broadcast);
        if (typeof d.loginBanner !== 'undefined') renderLoginBottomBanner(d.loginBanner);
      } catch (e) {}
      return;
    }

    appEl.innerHTML = `<div class="empty">${tr('loadingCourses')}</div>`;

    let courses = [];
    try {
      const r = await fetch('/api/proxy?action=courses');
      const d = await r.json();
      courses = d.courses || [];
      cachedCourses = courses;
      if (typeof d.broadcast !== 'undefined') {
        renderBroadcastBanner(d.broadcast);
      }
      if (typeof d.loginBanner !== 'undefined') {
        renderLoginBottomBanner(d.loginBanner);
      }
    } catch (e) {
      cachedCourses = [];
    }

    renderLoginForm(courses, errMsg);
  }

  async function boot() {
    enableContentProtection();
    setupLangToggleBtn();
    setupThemeToggleBtn();
    const token = localStorage.getItem('qb_auth_token');
    if (!token) return showLogin();

    const activeSlug = localStorage.getItem('qb_active_course');
    if (activeSlug) {
      const preParsed = parseCourseSlug(activeSlug);
      const defLang = preParsed.langCode === 'fa' ? 'fa' : 'en';
      const defDir = defLang === 'fa' ? 'rtl' : 'ltr';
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
    applyLangDOM();

    const appEl = document.getElementById('app');
    appEl.innerHTML = `<div class="empty">${tr('loadingQuestions')}</div>`;

    try {
      const res = await fetch('/api/proxy?action=qdata', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();

      if (!res.ok) {
        localStorage.removeItem('qb_auth_token');
        localStorage.removeItem('qb_is_guest');
        localStorage.setItem(LANG_KEY, 'en');
        localStorage.setItem(PDIR_KEY, 'ltr');
        return showLogin(data.error || tr('sessionExpired'));
      }

      const preLoginBar = document.getElementById('qb-login-bottom-bar');
      if (preLoginBar) preLoginBar.remove();

      if (data.username && data.username !== 'GUEST') {
        localStorage.setItem('qb_saved_user', data.username);
        localStorage.setItem('qb_uni_id', data.username);
      }
      if (data.fullName) localStorage.setItem('qb_saved_fullname', data.fullName);
      if (data.major) localStorage.setItem('qb_saved_major', data.major);
      if (data.term) localStorage.setItem('qb_saved_term', data.term);
      if (data.licenseCode) localStorage.setItem('qb_saved_code', data.licenseCode);
      if (Array.isArray(data.allowedCourses)) {
        window.QB_ALLOWED_COURSES = data.allowedCourses;
        localStorage.setItem('qb_allowed_courses', JSON.stringify(data.allowedCourses));
      }
      if (data.guest) localStorage.setItem('qb_is_guest', '1');
      else localStorage.removeItem('qb_is_guest');

      const parsed = parseCourseSlug(data.course);
      const courseDefaultLang = parsed.langCode === 'fa' ? 'fa' : 'en';
      const courseDefaultDir = courseDefaultLang === 'fa' ? 'rtl' : 'ltr';
      if (localStorage.getItem(LANG_COURSE_KEY) !== data.course || !localStorage.getItem(LANG_KEY)) {
        localStorage.setItem(LANG_KEY, courseDefaultLang);
        localStorage.setItem(LANG_COURSE_KEY, data.course);
        localStorage.setItem(PDIR_KEY, courseDefaultDir);
      }
      if (localStorage.getItem(QDIR_COURSE_KEY) !== data.course || !localStorage.getItem(QDIR_KEY)) {
        localStorage.setItem(QDIR_KEY, courseDefaultDir);
        localStorage.setItem(QDIR_COURSE_KEY, data.course);
      }
      applyLangDOM();

      const isGuestMode = !!(data.guest || (data.qdata && data.qdata.isGuestPreview));
      window.QDATA = data.qdata;
      window.QCOURSE = {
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
        isGuest: isGuestMode,
        totalFullQuestions: (data.qdata && data.qdata.totalFullQuestions) || 0
      };

      const logoutBtn = document.getElementById('top-logout-btn');
      if (logoutBtn) {
        logoutBtn.style.display = 'inline-flex';
        logoutBtn.onclick = () => {
          if (confirm(tr('confirmLogout'))) window.QB_LOGOUT();
        };
      }
      const syncBtn = document.getElementById('top-sync-btn');
      if (syncBtn) {
        syncBtn.style.display = isGuestMode ? 'none' : 'inline-flex';
      }
      syncSearchVisibility();

      renderBroadcastBanner(data.broadcast);
      renderWatermark(data.watermark);
      startHeartbeat(token);

      if (!document.getElementById('qb-app-script')) {
        const s = document.createElement('script');
        s.id = 'qb-app-script';
        s.src = '/js/app.js?v=36';
        document.body.appendChild(s);
      } else if (typeof window.QB_ON_LANG_CHANGE === 'function') {
        window.QB_ON_LANG_CHANGE();
      }
    } catch (err) {
      showLogin(tr('errorLoadingQuestions'));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();