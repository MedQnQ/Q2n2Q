(function () {
'use strict';
const D = window.QDATA, Q = D.questions, S = D.sessions;
const COURSE = window.QCOURSE || { slug: 'general', title: 'Medical' };
const byId = {}; Q.forEach(q => byId[q.id] = q);
const sessById = {}; S.forEach(s => sessById[s.id] = s);
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const FA = '۰۱۲۳۴۵۶۷۸۹';
const isFa = () => (window.QB_GET_LANG ? window.QB_GET_LANG() : document.documentElement.getAttribute('lang')) === 'fa';
const fa = n => isFa() ? String(n).replace(/\d/g, d => FA[d]) : String(n);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

/* ---------- bilingual dictionary ---------- */
const T = {
  en: {
    navHome: 'Home',
    navSessions: 'Sessions',
    navExams: 'Exams',
    navBuilder: 'Quiz Builder',
    navSaved: 'Saved',
    navTraps: 'Traps',
    kindMarked: 'Saved',
    kindWrong: 'My mistakes',
    kindUnanswered: 'Unanswered',
    kindCorrect: 'My correct answers',
    kindRepeated: 'Most repeated',
    kindAll: 'All questions',
    examFile: 'Exam file',
    myCollection: 'My collection',
    detailedAnswer: 'Detailed answer',
    answer: 'Answer',
    option: 'Option',
    lesson: 'Lesson',
    stepsSummary: 'Step by step to the answer',
    origQuestionSummary: 'Original question: answer and lesson',
    repeatedInExams: 'Repeated in exams:',
    relatedQuestions: 'Related questions:',
    questionWord: 'Question',
    qShortPrefix: 'Q',
    bookmarkAria: 'Save question',
    bookmarkTitle: 'Save / Bookmark (Shortcut: B)',
    optionsAria: 'Options',
    strikeOptTitle: 'Cross out eliminated option (or right-click)',
    showAnswer: 'Show answer',
    hideAnswer: 'Hide answer',
    retry: 'Retry',
    correct: 'Correct',
    wrong: 'Wrong',
    unanswered: 'Unanswered',
    notePlaceholder: 'My personal note (e.g. key takeaway or why I saved it)…',
    timedExamSection: 'Timed exam from this section',
    aboutSession: 'About this session',
    fltAll: 'All',
    fltLeft: 'Unanswered',
    fltOk: 'Correct',
    fltNo: 'Wrong',
    fltMk: 'Saved',
    fltNotes: 'With notes',
    sortRep: 'Most repeated first',
    sortRepTitle: 'Questions found in more exam files come first',
    emptyFilter: 'No questions match this filter.',
    emptyMarked: 'Nothing saved yet. Use the star on any question to collect it and write personal notes here.',
    emptyWrong: 'No wrong answers recorded yet.',
    emptySection: 'No questions in this section.',
    pageNotFound: 'Page not found',
    backHome: 'Back home',
    startWithSessions: 'Start with sessions',
    examFiles: 'Exam files',
    switchCourse: 'Switch Course',
    logoutBtn: 'Logout',
    switchLogout: 'Switch Course / Logout',
    pickUpLeftOff: 'Pick up where you left off',
    continueBtn: 'Continue',
    unfinishedExamHome: 'You have an unfinished exam:',
    resumeExam: 'Resume exam',
    questionsStat: 'Questions',
    accuracyStat: 'Accuracy',
    bookmarkedStat: 'Saved',
    toReview: 'saved & notes',
    questionsCountUnit: 'questions',
    in3PlusExams: 'questions in 3+ exam files',
    examTraps: 'Exam traps',
    notesUnit: 'notes',
    sourcesUnit: 'sources',
    examsPageIntro: 'Each source file is rebuilt as an exam with its own questions and numbering. Review it in practice mode or sit it timed.',
    origNumbering: ' · original numbering where available',
    leftStat: 'Left',
    nothingToStart: 'Nothing to start here yet.',
    startHeading: 'Start',
    shuffleOrder: 'Shuffle order',
    timedExamEnd: 'Timed exam (answers at the end)',
    practiceInstant: 'Practice mode (instant feedback)',
    attemptHistory: 'Attempt history',
    reportReview: 'Report & review',
    finishSeeResults: 'Finish & see results',
    resultsEyebrow: 'Results',
    retake: 'Retake',
    bookmarkMistakes: 'Save mistakes & blanks',
    timeStat: 'Time',
    avgPaceStat: 'Avg. Pacing',
    secUnit: 's',
    minUnit: 'min',
    perfBySession: 'Performance by session',
    tblSession: 'Session',
    tblCorrect: 'Correct',
    tblWrong: 'Wrong',
    tblBlank: 'Blank',
    tblScore: 'Score',
    reviewHeading: 'Review',
    mistakesBlanksOnly: 'Mistakes & blanks only',
    prevBtn: '← Previous',
    nextBtn: 'Next →',
    backArrow: '←',
    quickReview: 'Quick review',
    examTrapTag: 'Exam trap',
    goToQuestion: 'Go to question',
    searchHeading: 'Search',
    searchEmpty: 'Search the questions, answers and lessons.',
    whereQ: 'in the question',
    whereA: 'in the answer',
    whereL: 'in the lesson',
    first60Note: 'Only the first 60 results are shown; try a more specific phrase.',
    settingsHeading: 'Settings',
    courseAccount: 'Course & Account',
    appearance: 'Appearance',
    themeAuto: 'Auto',
    themeLight: 'Light',
    themeDark: 'Dark',
    pageDirHeading: 'Page direction',
    qDirHeading: 'Questions direction',
    dirRtl: 'RTL (Right-to-Left)',
    dirLtr: 'LTR (Left-to-Right)',
    textSize: 'Text size',
    lessonsHeading: 'Lessons',
    openLessonsAuto: 'Open lessons automatically after answering',
    backupHeading: 'Back up progress & saved questions',
    backupNote: 'Your study progress is saved in this browser and automatically synced to the server every 3 minutes.',
    downloadBackup: 'Download backup',
    importFile: 'Import file',
    resetHeading: 'Reset',
    resetProgNote: 'Clears answer history and exam attempts for a 2nd study pass while keeping all your saved questions and personal notes intact.',
    resetProgBtn: 'Reset answers & exams (keep saved & notes)',
    resetMarksBtn: 'Clear saved questions & personal notes',
    resetListBtn: 'Reset section answers (keep notes)',
    confirmResetList: 'Clear your answers in this section for a 2nd study pass? Your saved questions and personal notes will be kept.',
    toastImported: 'Backup imported',
    toastInvalid: 'Invalid file',
    toastRemovedMark: 'Removed from Saved',
    toastCleared: 'Cleared',
    confirmLogout: 'Are you sure you want to log out?',
    confirmClearProg: 'Clear all answer history and exam records for a 2nd study pass? (Your saved questions and personal notes will be kept)',
    confirmClearMarks: 'Clear all saved questions and personal notes?',
    kbHintHtml: '<span><b>Shortcuts:</b> <kbd>1</kbd>–<kbd>4</kbd> Pick option</span><span>· <kbd>←</kbd> <kbd>→</kbd> Next/Prev question</span><span>· <kbd>B</kbd> Save</span><span>· <kbd>Space</kbd> Show/Hide answer</span><span>· <b>Right-click</b> or <kbd>✕</kbd> Cross out option</span>',
    builderTitle: 'Custom Quiz Builder',
    builderEyebrow: 'CUSTOM QUIZ',
    builderSub: 'Combine specific sessions, filter by question type, and set your custom count & timer.',
    builderIntro: 'Select any combination of sessions, filter by question status (unanswered, mistakes, saved, or repeated), and customize the question count and timer.',
    bldrStepSessions: '1. Select Sessions / Chapters',
    bldrSelectAll: 'Select all',
    bldrClearAll: 'Clear all',
    bldrStepType: '2. Question Filter / Type',
    bldrTypeAll: 'All questions',
    bldrTypeLeft: 'Unanswered only',
    bldrTypeWrong: 'My mistakes only',
    bldrTypeMarked: 'Saved only',
    bldrTypeWrongLeft: 'Mistakes + Unanswered',
    bldrTypeWrongMarked: 'Mistakes + Saved',
    bldrTypeRepeated: 'Most repeated (3+ exams)',
    bldrStepCount: '3. Number of Questions',
    bldrMaxAvail: 'available matching questions',
    bldrStepTime: '4. Timer & Question Order',
    bldrTimeAuto: 'Auto (1 min per question)',
    bldrTimeFree: 'Unlimited (count-up timer)',
    bldrTimeCustom: 'Custom time (minutes):',
    bldrStartTimed: 'Start Timed Exam',
    bldrStartPractice: 'Start in Practice Mode',
    bldrNoMatch: 'No questions match your selected sessions and filter.',
    savedDisplayHeading: 'Display & Study Options:',
    savedIncQ: 'Question stem & options',
    savedIncNote: 'My personal notes',
    savedIncAns: 'Reveal all answers & explanations',
    savedIncLesson: 'Expand all lessons',
    navDashboard: 'Dashboard',
    dashTitle: 'Student Dashboard & Analytics',
    dashOverallTitle: 'Student Dashboard & Analytics',
    dashEyebrow: 'OVERALL PERFORMANCE ACROSS ALL COURSES',
    dashOverallEyebrow: 'OVERALL PERFORMANCE ACROSS ALL COURSES',
    dashSub: 'Overall study summary across all your enrolled courses, plus detailed analytics for the active course below.',
    dashOverallSub: 'Overall study summary across all your enrolled courses, plus detailed analytics for the active course below.',
    dashPerfHeading: 'Performance Analysis in This Course',
    dashCompletion: 'Completion',
    dashAnswered: 'Answered',
    dashExamsDone: 'Exams Completed',
    dashAvgExamScore: 'Avg. Exam Score',
    dashAvgPace: 'Avg. Pacing / Q',
    dashNetScore: 'Net Score (with -1/3 Penalty)',
    dashHighYieldMastery: '3+ Exam Repeated Mastery',
    dashRepeatedMastery: '3+ Exam Repeated Mastery',
    dashSessionBreakdown: 'Session Mastery Breakdown',
    dashProfileHeading: 'Student Profile & Password',
    dashSecurityHeading: 'Account & Device Management',
    dashEditProfileBtn: 'Save Profile & Password Changes',
    dashFullName: 'Full Name',
    dashMajor: 'Field of Study / Major',
    dashTerm: 'Semester',
    dashReferral: 'Inviter Referral Code',
    dashMyReferralTitle: 'Your Personal Referral Code',
    dashMyRefTitle: 'Your Personal Referral Code',
    dashMyReferralSub: 'Share this code with classmates for registration:',
    dashMyRefDesc: 'Share this code with classmates for registration:',
    dashReferredCount: 'Students invited with your code',
    dashCopyCode: 'Copy Code',
    dashCopyRefBtn: 'Copy Code',
    dashCopied: 'Copied',
    dashRefCopied: 'Referral code copied',
    dashCurPass: 'Current Password (only if changing password)',
    dashNewPass: 'New Password (optional)',
    dashConfirmPass: 'Confirm New Password',
    dashPassHint: 'Min 8 chars: 1 uppercase (A-Z), 1 lowercase (a-z), and 1 symbol (e.g. @, #, !, $, _, .).',
    dashDeviceTitle: 'Single-Device Lock Reset (Every 15 Days)',
    dashDeviceDesc: 'Each account is locked to 1 device. You can reset your registered device lock once every 15 days.',
    dashCurDeviceLabel: 'Currently Locked Device:',
    dashCurrentDevice: 'Currently Locked Device',
    dashDeviceNone: 'Current Browser',
    dashResetDeviceBtn: 'Reset My Device Lock Now',
    dashRedeemTitle: 'Add New Course License',
    dashRedeemDesc: 'Have a license code for another course? Redeem it here to add it to your account.',
    dashRedeemBtn: 'Redeem License',
    dashGuestNotice: 'You are currently in Guest Preview Mode (10 sample questions per course). Log in or register with a license code to unlock all features.',
    guestLockTitle: 'Account & License Required',
    guestLockDesc: 'Custom Quiz Builder, Timed Exams, Saving Questions, and Personal Notes are unavailable in Guest Mode. Please log in or register with a license code to access this feature.',
    guestLockBtn: 'Login / Register with License Code',
    guestLockLoginBtn: 'Login / Register with License Code',
    guestLockToast: 'You need an account and license code to use this feature.',
    syncOkLbl: 'Synced',
    syncOffLbl: 'Local Save',
    syncingLbl: 'Syncing...',
    syncManualToast: 'Study progress synced with server'
  },
  fa: {
    navHome: 'خانه',
    navSessions: 'جلسات',
    navExams: 'آزمون‌ها',
    navBuilder: 'آزمون‌ساز',
    navSaved: 'نشان‌شده‌ها',
    navTraps: 'دام‌ها',
    kindMarked: 'نشان‌شده‌ها',
    kindWrong: 'غلط‌های من',
    kindUnanswered: 'بی‌پاسخ‌ها',
    kindCorrect: 'پاسخ‌های درست من',
    kindRepeated: 'پرتکرارترین سؤالات',
    kindAll: 'همه سؤالات',
    examFile: 'فایل آزمون',
    myCollection: 'مجموعه من',
    detailedAnswer: 'پاسخ تشریحی',
    answer: 'پاسخ',
    option: 'گزینه',
    lesson: 'درس‌نامه',
    stepsSummary: 'گام‌به‌گام تا پاسخ',
    origQuestionSummary: 'سؤال اصلی: پاسخ تشریحی و درس‌نامه',
    repeatedInExams: 'تکرارشده در آزمون‌ها:',
    relatedQuestions: 'سؤالات مرتبط:',
    questionWord: 'سؤال',
    qShortPrefix: 'س',
    bookmarkAria: 'نشان کردن سؤال',
    bookmarkTitle: 'نشان کردن (میانبر: B)',
    optionsAria: 'گزینه‌ها',
    strikeOptTitle: 'خط زدن گزینه ردشده (یا کلیک راست روی گزینه)',
    showAnswer: 'نمایش پاسخ',
    hideAnswer: 'مخفی کردن پاسخ',
    retry: 'تلاش مجدد',
    correct: 'درست',
    wrong: 'نادرست',
    unanswered: 'بی‌پاسخ',
    notePlaceholder: 'یادداشت شخصی من (مثلاً نکته کلیدی یا دلیل نشان کردن سؤال)…',
    timedExamSection: 'آزمون زمان‌دار از این بخش',
    aboutSession: 'درباره این جلسه',
    fltAll: 'همه',
    fltLeft: 'بی‌پاسخ',
    fltOk: 'درست',
    fltNo: 'نادرست',
    fltMk: 'نشان‌شده',
    fltNotes: 'دارای یادداشت شخصی',
    sortRep: 'ابتدا پرتکرارترین‌ها',
    sortRepTitle: 'سؤالاتی که در آزمون‌های بیشتری تکرار شده‌اند بالاتر نمایش داده می‌شوند',
    emptyFilter: 'هیچ سؤالی با این فیلتر مطابقت ندارد.',
    emptyMarked: 'هنوز سؤالی نشان نشده است. با زدن ستاره کنار هر سؤال، آن را اینجا ذخیره کنید و یادداشت شخصی بنویسید.',
    emptyWrong: 'هنوز هیچ پاسخ نادرستی ثبت نشده است.',
    emptySection: 'سؤالی در این بخش وجود ندارد.',
    pageNotFound: 'صفحه پیدا نشد',
    backHome: 'بازگشت به خانه',
    startWithSessions: 'شروع با جلسات',
    examFiles: 'فایل‌های آزمون',
    switchCourse: 'تغییر درس',
    logoutBtn: 'خروج',
    switchLogout: 'تغییر درس / خروج',
    pickUpLeftOff: 'ادامه مطالعه از آخرین بخش',
    continueBtn: 'ادامه',
    unfinishedExamHome: 'یک آزمون ناتمام دارید:',
    resumeExam: 'ادامه آزمون',
    questionsCountUnit: 'سؤال',
    questionsStat: 'سؤالات',
    accuracyStat: 'دقت پاسخگویی',
    bookmarkedStat: 'نشان‌شده‌ها',
    toReview: 'ذخیره‌شده و یادداشت‌ها',
    in3PlusExams: 'سؤال در ۳+ آزمون',
    examTraps: 'دام‌های امتحانی',
    notesUnit: 'نکته',
    sourcesUnit: 'منبع',
    examsPageIntro: 'هر فایل آزمون با سؤالات و شماره‌گذاری اصلی خود بازسازی شده است. می‌توانید آن را در حالت تمرینی مرور کنید یا به صورت زمان‌دار آزمون دهید.',
    origNumbering: ' · با شماره‌گذاری اصلی آزمون',
    leftStat: 'باقی‌مانده',
    nothingToStart: 'هنوز سؤالی برای شروع در این بخش وجود ندارد.',
    startHeading: 'شروع آزمون',
    shuffleOrder: 'ترتیب تصادفی سؤالات (بُر زدن)',
    timedExamEnd: 'آزمون زمان‌دار (پاسخ‌ها در پایان)',
    practiceInstant: 'حالت تمرینی (پاسخ آنی)',
    attemptHistory: 'سوابق آزمون',
    reportReview: 'کارنامه و بررسی',
    finishSeeResults: 'پایان آزمون و مشاهده کارنامه',
    resultsEyebrow: 'کارنامه آزمون',
    retake: 'آزمون مجدد',
    bookmarkMistakes: 'نشان کردن غلط‌ها و بی‌پاسخ‌ها',
    timeStat: 'زمان کل',
    avgPaceStat: 'میانگین سرعت',
    secUnit: ' ثانیه',
    minUnit: 'دقیقه',
    perfBySession: 'عملکرد به تفکیک جلسات',
    tblSession: 'جلسه',
    tblCorrect: 'درست',
    tblWrong: 'نادرست',
    tblBlank: 'بی‌پاسخ',
    tblScore: 'نمره',
    reviewHeading: 'بررسی سؤالات',
    mistakesBlanksOnly: 'فقط غلط‌ها و بی‌پاسخ‌ها',
    prevBtn: '→ سؤال قبلی',
    nextBtn: 'سؤال بعدی ←',
    backArrow: '→',
    quickReview: 'مرور سریع',
    examTrapTag: 'دام امتحانی',
    goToQuestion: 'مشاهده سؤال',
    searchHeading: 'جستجو',
    searchEmpty: 'در متن سؤالات، پاسخ‌های تشریحی و درس‌نامه‌ها جستجو کنید.',
    whereQ: 'در صورت سؤال',
    whereA: 'در پاسخ تشریحی',
    whereL: 'در درس‌نامه',
    first60Note: 'فقط ۶۰ نتیجه اول نمایش داده شده است؛ عبارت دقیق‌تری را جستجو کنید.',
    settingsHeading: 'تنظیمات',
    courseAccount: 'درس و حساب کاربری',
    appearance: 'ظاهر سایت',
    themeAuto: 'خودکار',
    themeLight: 'روشن',
    themeDark: 'تاریک',
    pageDirHeading: 'چیدمان صفحه',
    qDirHeading: 'چیدمان سؤالات',
    dirRtl: 'راست‌چین (RTL)',
    dirLtr: 'چپ‌چین (LTR)',
    textSize: 'اندازه متن',
    lessonsHeading: 'درس‌نامه‌ها',
    openLessonsAuto: 'باز شدن خودکار درس‌نامه پس از پاسخگویی',
    backupHeading: 'پشتیبان‌گیری از پیشرفت و نشان‌شده‌ها',
    backupNote: 'پیشرفت مطالعاتی شما علاوه بر مرورگر، هر ۳ دقیقه به‌طور خودکار در سرور هم ذخیره می‌شود.',
    downloadBackup: 'دانلود فایل پشتیبان',
    importFile: 'بارگذاری فایل پشتیبان',
    resetHeading: 'بازنشانی اطلاعات (دور دوم مطالعه)',
    resetProgNote: 'پاک کردن تاریخچه پاسخ‌ها و کارنامه‌ها برای دور دوم مطالعه، بدون پاک شدن سؤالات ستاره‌دار و یادداشت‌های شخصی شما.',
    resetProgBtn: 'پاک کردن پاسخ‌ها و آزمون‌ها (حفظ یادداشت‌ها و نشان‌ها)',
    resetMarksBtn: 'پاک کردن نشان‌شده‌ها و یادداشت‌های شخصی',
    resetListBtn: 'ریست پاسخ‌های این بخش (حفظ یادداشت‌ها)',
    confirmResetList: 'پاسخ‌های شما در این بخش برای دور دوم مطالعه پاک شود؟ (نشان‌شده‌ها و یادداشت‌های شخصی شما حفظ می‌شوند)',
    toastImported: 'فایل پشتیبان با موفقیت بارگذاری شد',
    toastInvalid: 'فایل نامعتبر است',
    toastRemovedMark: 'از نشان‌شده‌ها حذف شد',
    toastCleared: 'پاک شد',
    confirmLogout: 'آیا می‌خواهید از حساب کاربری خود خارج شوید؟',
    confirmClearProg: 'تمام پاسخ‌ها و سوابق آزمون برای دور دوم مطالعه پاک شود؟ (سؤالات نشان‌شده و یادداشت‌های شخصی شما حفظ خواهند شد)',
    confirmClearMarks: 'تمام سؤالات نشان‌شده و یادداشت‌های شخصی پاک شود؟',
    kbHintHtml: '<span><b>میانبرهای کیبورد:</b> <kbd>1</kbd> تا <kbd>4</kbd> انتخاب گزینه</span><span>· <kbd>←</kbd> <kbd>→</kbd> سؤال بعد/قبل</span><span>· <kbd>B</kbd> نشان‌گذاری</span><span>· <kbd>Space</kbd> نمایش/مخفی پاسخ</span><span>· <b>کلیک راست</b> یا <kbd>✕</kbd> خط زدن گزینه</span>',
    builderTitle: 'آزمون‌ساز شخصی‌سازی‌شده',
    builderEyebrow: 'آزمون اختصاصی',
    builderSub: 'انتخاب جلسات دلخواه، نوع سؤالات (غلط‌ها، نزده‌ها، نشان‌شده‌ها)، تعداد و زمان آزمون',
    builderIntro: 'جلسات مورد نظر خود را تیک بزنید، نوع سؤالات و تعداد آن‌ها را مشخص کنید و با زمان دلخواه یا در حالت تمرینی آزمون اختصاصی خودتان را بسازید.',
    bldrStepSessions: '۱. انتخاب جلسات و فصول',
    bldrSelectAll: 'انتخاب همه جلسات',
    bldrClearAll: 'لغو انتخاب همه',
    bldrStepType: '۲. نوع سؤالات',
    bldrTypeAll: 'همه سؤالات',
    bldrTypeLeft: 'فقط نزده‌ها (بی‌پاسخ)',
    bldrTypeWrong: 'فقط غلط‌های من',
    bldrTypeMarked: 'فقط نشان‌شده‌ها',
    bldrTypeWrongLeft: 'غلط‌ها + نزده‌ها',
    bldrTypeWrongMarked: 'غلط‌ها + نشان‌شده‌ها',
    bldrTypeRepeated: 'پرتکرارها (۳+ آزمون)',
    bldrStepCount: '۳. تعداد سؤالات آزمون',
    bldrMaxAvail: 'سؤال منطبق موجود است',
    bldrStepTime: '۴. زمان آزمون و ترتیب سؤالات',
    bldrTimeAuto: 'خودکار (۱ دقیقه به ازای هر سؤال)',
    bldrTimeFree: 'بدون محدودیت زمانی (تایمر آزاد)',
    bldrTimeCustom: 'زمان دلخواه (به دقیقه):',
    bldrStartTimed: 'شروع آزمون زمان‌دار',
    bldrStartPractice: 'مرور در حالت تمرینی (پاسخ آنی)',
    bldrNoMatch: 'هیچ سؤالی با جلسات و فیلتر انتخابی شما مطابقت ندارد.',
    savedDisplayHeading: 'تنظیمات نمایش سؤالات نشان‌شده و یادداشت‌ها:',
    savedIncQ: 'صورت سؤال و گزینه‌ها',
    savedIncNote: 'یادداشت‌های شخصی من',
    savedIncAns: 'نمایش خودکار همه پاسخ‌های تشریحی',
    savedIncLesson: 'باز کردن خودکار همه درس‌نامه‌ها',
    navDashboard: 'داشبورد',
    dashTitle: 'داشبورد کاربری و تحلیل عملکرد',
    dashOverallTitle: 'داشبورد کاربری و تحلیل عملکرد',
    dashEyebrow: 'عملکرد کل در تمام دروس فعال اکانت',
    dashOverallEyebrow: 'عملکرد کل در تمام دروس فعال اکانت',
    dashSub: 'خلاصه کل عملکرد شما در تمام دروس ثبت‌شده روی اکانت، به همراه تحلیل تخصصی درس فعلی در کادرهای پایین.',
    dashOverallSub: 'خلاصه کل عملکرد شما در تمام دروس ثبت‌شده روی اکانت، به همراه تحلیل تخصصی درس فعلی در کادرهای پایین.',
    dashPerfHeading: 'تحلیل عملکرد در این درس',
    dashCompletion: 'تکمیل سؤالات',
    dashAnswered: 'پاسخ داده‌شده',
    dashExamsDone: 'آزمون‌های ثبت‌شده',
    dashAvgExamScore: 'میانگین درصد آزمون‌ها',
    dashAvgPace: 'میانگین سرعت تست‌زنی',
    dashNetScore: 'تراز خالص با نمره منفی (۱/۳-)',
    dashHighYieldMastery: 'تسلط بر سؤالات پرتکرار (۳+ آزمون)',
    dashRepeatedMastery: 'تسلط بر سؤالات پرتکرار (۳+ آزمون)',
    dashSessionBreakdown: 'درصد تسلط به تفکیک جلسات',
    dashProfileHeading: 'اطلاعات کاربری و تغییر رمز عبور',
    dashSecurityHeading: 'مدیریت حساب و قفل دستگاه',
    dashEditProfileBtn: 'ذخیره اطلاعات و تغییرات رمز عبور',
    dashFullName: 'نام و نام خانوادگی',
    dashMajor: 'رشته تحصیلی',
    dashTerm: 'سمستر',
    dashReferral: 'کد معرف ثبت‌شده هنگام ورود',
    dashMyReferralTitle: 'کد معرف اختصاصی شما (دعوت دوستان)',
    dashMyRefTitle: 'کد معرف اختصاصی شما (دعوت دوستان)',
    dashMyReferralSub: 'این کد اختصاصی را می‌توانید برای ثبت‌نام به دوستان خود بدهید:',
    dashMyRefDesc: 'این کد اختصاصی را می‌توانید برای ثبت‌نام به دوستان خود بدهید:',
    dashReferredCount: 'تعداد دعوت‌شده‌ها با کد شما',
    dashCopyCode: 'کپی کد معرف',
    dashCopyRefBtn: 'کپی کد معرف',
    dashCopied: 'کپی شد',
    dashRefCopied: 'کد معرف کپی شد',
    dashCurPass: 'رمز عبور فعلی (فقط در صورت تغییر رمز)',
    dashNewPass: 'رمز عبور جدید (اختیاری)',
    dashConfirmPass: 'تکرار رمز عبور جدید',
    dashPassHint: 'حداقل ۸ کاراکتر: شامل یک حرف بزرگ (A-Z)، یک حرف کوچک (a-z) و یک علامت (مثل @ # ! $ _ .).',
    dashDeviceTitle: 'ریست قفل دستگاه (هر ۱۵ روز یک‌بار)',
    dashDeviceDesc: 'هر حساب کاربری روی یک دستگاه قفل می‌شود. شما هر ۱۵ روز یک‌بار می‌توانید قفل دستگاه خود را ریست کنید.',
    dashCurDeviceLabel: 'دستگاه ست‌شده فعلی دانشجو:',
    dashCurrentDevice: 'دستگاه ست‌شده فعلی دانشجو',
    dashDeviceNone: 'مرورگر فعلی شما',
    dashResetDeviceBtn: 'ریست قفل دستگاه من (ثبت این دستگاه)',
    dashRedeemTitle: 'افزودن کد لایسنس درس جدید',
    dashRedeemDesc: 'اگر کد لایسنس درس دیگری را تهیه کرده‌اید، اینجا وارد کنید تا به حساب شما اضافه شود.',
    dashRedeemBtn: 'ثبت و فعال‌سازی لایسنس',
    dashGuestNotice: 'شما در حال حاضر در «حالت مهمان» هستید (۱۰ سؤال نمونه از هر درس). برای دسترسی به تمام امکانات، با حساب کاربری و کد لایسنس وارد شوید.',
    guestLockTitle: 'نیازمند حساب کاربری و کد لایسنس',
    guestLockDesc: 'در حالت مهمان امکان استفاده از آزمون‌ساز شخصی، آزمون‌های زمان‌دار، ذخیره سؤالات و نوشتن یادداشت شخصی وجود ندارد. برای استفاده از این بخش باید حساب کاربری و کد لایسنس داشته باشید.',
    guestLockBtn: 'ورود به حساب / ثبت‌نام با کد لایسنس',
    guestLockLoginBtn: 'ورود به حساب / ثبت‌نام با کد لایسنس',
    guestLockToast: 'برای استفاده از این قابلیت باید حساب کاربری و کد لایسنس داشته باشید.',
    syncOkLbl: 'ذخیره در سرور',
    syncOffLbl: 'ذخیره محلی',
    syncingLbl: 'در حال همگام‌سازی...',
    syncManualToast: 'پیشرفت مطالعاتی شما در سرور ذخیره شد'
  }
};
const t = k => { const l = isFa() ? 'fa' : 'en'; return (T[l] && T[l][k]) || T.en[k] || k; };
const isGuestMode = () => !!(COURSE && COURSE.isGuest) || localStorage.getItem('qb_is_guest') === '1';

if (window.QB_SYNC_SEARCH) window.QB_SYNC_SEARCH();

// تمیز کردن لینک‌های هدر در index.html از علامت #
$$('a[href^="#/"]').forEach(a => a.setAttribute('href', a.getAttribute('href').slice(1)));

/* ---------- icons ---------- */
const IC = {
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  exam: '<rect x="6" y="4" width="12" height="17" rx="1"/><path d="M9 4V3h6v1M9 11h6M9 15h4"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  star: '<path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  redo: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  fire: '<path d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  device: '<rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  gift: '<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'
};
const ico = (n, fill) => `<svg viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || IC.list}</svg>`;

/* ---------- open-bottom circular gauge chart (240° horseshoe arc open at bottom) ---------- */
function renderArcGauge(pctVal, doneCount, totalCount, labelText, colorCls) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(pctVal) || 0)));
  const arcLen = 184.3; // 2 * Math.PI * 44 * (240 / 360)
  const dashOffset = (arcLen * (1 - clamped / 100)).toFixed(2);
  const strokeColor = clamped >= 70 ? 'var(--teal)' : (clamped >= 35 ? 'var(--mustard)' : 'var(--rust)');
  const pctStr = fa(clamped) + (isFa() ? '٪' : '%');
  const ratioStr = `${fa(doneCount != null ? doneCount : 0)}/${fa(totalCount != null ? totalCount : 0)}`;
  const lbl = labelText || (isFa() ? 'تکمیل سؤالات' : 'Completion');
  return `
    <div class="arc-gauge-card ${colorCls || 'g-teal'}" role="img" aria-label="${esc(lbl)}: ${pctStr}">
      <svg class="arc-gauge-svg" viewBox="0 0 120 92" aria-hidden="true">
        <path class="arc-gauge-track" d="M 21.89 76 A 44 44 0 1 1 98.11 76"/>
        <path class="arc-gauge-fill" d="M 21.89 76 A 44 44 0 1 1 98.11 76" style="stroke:${strokeColor};stroke-dasharray:${arcLen};stroke-dashoffset:${dashOffset}"/>
        <text x="60" y="51" class="arc-gauge-pct">${pctStr}</text>
        <text x="60" y="79" class="arc-gauge-OpenSub">${ratioStr}</text>
      </svg>
      <div class="arc-gauge-lbl">${esc(lbl)}</div>
    </div>
  `;
}

function renderGuestLockedPage(featureTitle) {
  const eyeTxt = isFa() ? 'محدودیت حالت مهمان' : 'GUEST MODE RESTRICTION';
  return `
    <header class="opener g-mustard"><i class="d1"></i><i class="d2"></i><i class="d3"></i>
      <p class="eyebrow">${eyeTxt}</p>
      <h1>${esc(featureTitle || t('guestLockTitle'))}</h1>
    </header>
    <div class="guest-lock-card">
      <div class="lock-ico">${ico('lock')}</div>
      <h2 style="font-size:1.25rem;margin-bottom:.45rem">${t('guestLockTitle')}</h2>
      <p style="max-width:34rem;margin:0 auto 1.2rem;color:var(--muted);font-size:.94rem">${t('guestLockDesc')}</p>
      <div style="display:flex;gap:.65rem;justify-content:center;flex-wrap:wrap">
        <button type="button" class="btn teal" data-act="guest-auth">${ico('user')} ${t('guestLockBtn')}</button>
        <a class="btn alt" href="/sessions">${ico('list')} ${t('startWithSessions')}</a>
      </div>
    </div>
  `;
}

/* ---------- state (isolated per course + cloud sync + global appearance prefs) ---------- */
const KEY = 'qb_state_' + COURSE.slug + ':v1';
const PREF_KEY = 'qb_global_prefs:v1';
function load() { try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (e) {} return null; }
function loadGlobalPrefs() { try { return JSON.parse(localStorage.getItem(PREF_KEY) || 'null'); } catch (e) { return null; } }
const st = Object.assign({ a: {}, m: {}, sk: {}, att: [], draft: null, custom: null, last: null }, load() || {});
st.sk = st.sk || {};

// Merge savedProgress from server on initial load so progress persists across devices/cache clears
if (!isGuestMode() && COURSE.savedProgress && typeof COURSE.savedProgress === 'object') {
  const sp = COURSE.savedProgress;
  if (sp.a && typeof sp.a === 'object') {
    Object.keys(sp.a).forEach(k => {
      if (byId[k] && (!st.a[k] || (sp.a[k].t || 0) > (st.a[k].t || 0))) st.a[k] = sp.a[k];
    });
  }
  if (sp.m && typeof sp.m === 'object') {
    Object.keys(sp.m).forEach(k => {
      if (byId[k]) {
        if (!st.m[k]) st.m[k] = sp.m[k];
        else if ((!st.m[k].n || !st.m[k].n.trim()) && sp.m[k].n) st.m[k].n = sp.m[k].n;
      }
    });
  }
  if (sp.sk && typeof sp.sk === 'object') {
    Object.keys(sp.sk).forEach(k => {
      if (byId[k] && !st.sk[k]) st.sk[k] = sp.sk[k];
    });
  }
  if (Array.isArray(sp.att) && sp.att.length) {
    const have = new Set(st.att.map(x => x.id));
    sp.att.forEach(x => { if (x && x.id && !have.has(x.id)) st.att.push(x); });
    st.att.sort((a, b) => a.id - b.id);
  }
  if (!st.last && sp.last) st.last = sp.last;
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
}

st.set = Object.assign({ theme: 'auto', fs: 100, open: false }, st.set || {}, loadGlobalPrefs() || {});
if (st.last && st.last.startsWith('#/')) st.last = st.last.slice(1);
if (st.last === '/print-sheet' || st.last === '/list/marked') st.last = '/saved';

let saveT;
let syncDirty = false;
let syncInFlight = false;
let lastServerSyncOk = true;

function updateSyncButtonUI(status) {
  const btn = document.getElementById('top-sync-btn');
  const lbl = document.getElementById('top-sync-lbl');
  if (!btn) return;
  if (isGuestMode()) {
    btn.style.display = 'none';
    return;
  }
  btn.style.display = 'inline-flex';
  const okIco = btn.querySelector('.sync-ico-ok');
  const offIco = btn.querySelector('.sync-ico-off');
  btn.classList.remove('offline', 'syncing');
  if (status === 'syncing') {
    btn.classList.add('syncing');
    if (okIco) okIco.style.display = '';
    if (offIco) offIco.style.display = 'none';
    if (lbl) lbl.textContent = t('syncingLbl');
  } else if (status === 'offline' || !lastServerSyncOk) {
    btn.classList.add('offline');
    if (okIco) okIco.style.display = 'none';
    if (offIco) offIco.style.display = '';
    if (lbl) lbl.textContent = t('syncOffLbl');
  } else {
    if (okIco) okIco.style.display = '';
    if (offIco) offIco.style.display = 'none';
    if (lbl) lbl.textContent = t('syncOkLbl');
  }
}
window.QB_UPDATE_SYNC_UI = updateSyncButtonUI;

async function syncProgressToServer(isSilent) {
  if (isGuestMode() || syncInFlight) return false;
  const token = localStorage.getItem('qb_auth_token');
  if (!token) return false;
  syncInFlight = true;
  if (!isSilent) updateSyncButtonUI('syncing');

  let okCnt = 0, noCnt = 0;
  Q.forEach(q => {
    const a = st.a[q.id];
    if (a) { if (a.ok) okCnt++; else noCnt++; }
  });

  try {
    const res = await fetch('/api/proxy?action=sync_progress', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        course: COURSE.slug,
        totalQs: Q.length,
        answeredCount: okCnt + noCnt,
        correctCount: okCnt,
        wrongCount: noCnt,
        savedCount: Object.keys(st.m).length,
        examsCount: st.att.length,
        state: {
          a: st.a,
          m: st.m,
          sk: st.sk,
          att: st.att.slice(-50),
          last: st.last
        }
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.allCoursesSummary) {
        COURSE.allCoursesSummary = data.allCoursesSummary;
      }
      syncDirty = false;
      lastServerSyncOk = true;
      updateSyncButtonUI('ok');
      if (!isSilent) toast(t('syncManualToast'));
      return true;
    } else {
      lastServerSyncOk = false;
      updateSyncButtonUI('offline');
    }
  } catch (e) {
    lastServerSyncOk = false;
    updateSyncButtonUI('offline');
  } finally {
    syncInFlight = false;
  }
  return false;
}
window.QB_TRIGGER_SYNC = syncProgressToServer;

const topSyncBtn = document.getElementById('top-sync-btn');
if (topSyncBtn && !topSyncBtn.dataset.bound) {
  topSyncBtn.dataset.bound = '1';
  topSyncBtn.addEventListener('click', () => {
    syncProgressToServer(false);
  });
}
updateSyncButtonUI('ok');

// Periodic 3-minute cloud sync when changes exist
setInterval(() => {
  if (!document.hidden && syncDirty && !isGuestMode()) {
    syncProgressToServer(true);
  }
}, 180000);

function save() {
  syncDirty = true;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
      localStorage.setItem(PREF_KEY, JSON.stringify(st.set));
    } catch (e) {}
  }, 150);
}
window.addEventListener('pagehide', () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(st));
    localStorage.setItem(PREF_KEY, JSON.stringify(st.set));
  } catch (e) {}
});
function applySettings() {
  document.documentElement.setAttribute('data-theme', st.set.theme);
  document.documentElement.style.setProperty('--fs', (16 * st.set.fs / 100) + 'px');
  const mc = document.querySelector('meta[name=theme-color]');
  const dark = st.set.theme === 'dark' || (st.set.theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches);
  if (mc) mc.content = dark ? '#0f1721' : '#F5F2EA';
  updateSyncButtonUI(lastServerSyncOk ? 'ok' : 'offline');
  if (window.QB_SYNC_SEARCH) window.QB_SYNC_SEARCH();
}
window.QB_ON_THEME_TOGGLE = function (nextTheme) {
  st.set.theme = nextTheme;
  applySettings();
  save();
  const rad = document.querySelector(`input[name="theme"][value="${nextTheme}"]`);
  if (rad) rad.checked = true;
};
applySettings();
const peek = new Set();
let activeQId = null;

// Unified Saved page display preferences
const savedCfg = { incQ: true, incNote: true, incAns: false, incLesson: false };
const isSavedRoute = p => /^\/(saved|list\/marked)$/.test(p || getPath());

/* ---------- clean URL router helpers ---------- */
function getPath() {
  if (location.hash && location.hash.startsWith('#/')) {
    const clean = location.hash.slice(1);
    history.replaceState(null, '', clean);
    return clean;
  }
  return location.pathname || '/';
}
function navTo(path, replace = false) {
  let clean = path.startsWith('#/') ? path.slice(1) : (path.startsWith('/') ? path : '/' + path);
  if (clean === '/list/marked' || clean === '/print-sheet') clean = '/saved';
  if (replace) history.replaceState(null, '', clean);
  else history.pushState(null, '', clean);
  route();
}

/* ---------- exams ---------- */
const exCounts = {}; Q.forEach(q => q.exams.forEach(e => exCounts[e.name] = (exCounts[e.name] || 0) + 1));
const EX_DEF = Object.keys(exCounts).sort((a, b) => exCounts[b] - exCounts[a]).map((n, i) => [n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), n, ['navy', 'teal', 'rust', 'mustard'][i % 4]]);
const exams = EX_DEF.map(d => ({ slug: d[0], name: d[1], color: d[2], items: [] }));
const exByName = {}; exams.forEach(e => exByName[e.name] = e);
Q.forEach(q => {
  q.exams.forEach(e => {
    let ex = exByName[e.name];
    if (!ex) { ex = { slug: 'x' + exams.length, name: e.name, color: 'navy', items: [] }; exams.push(ex); exByName[e.name] = ex; }
    ex.items.push({ id: q.id, n: e.nums.length ? Math.min.apply(null, e.nums) : 999 });
  });
});
exams.forEach(e => e.items.sort((a, b) => a.n - b.n || byId[a.id].num - byId[b.id].num));
const exBySlug = {}; exams.forEach(e => exBySlug[e.slug] = e);
const exSlugOf = name => (exByName[name] || {}).slug;

const byNum = (a, b) => a.num - b.num;
const sessQs = id => Q.filter(q => q.session === id).sort(byNum);
function kindTitle(key) {
  const map = {
    marked: t('kindMarked'),
    wrong: t('kindWrong'),
    unanswered: t('kindUnanswered'),
    correct: t('kindCorrect'),
    repeated: t('kindRepeated'),
    all: t('kindAll'),
    custom: t('builderTitle')
  };
  return map[key] || key;
}
function resolve(key) {
  if (key === 'saved') key = 'marked';
  if (key.startsWith('session-')) {
    const s = sessById[key.slice(8)]; if (!s) return null;
    return { key, title: s.title, eyebrow: s.eyebrow, ids: sessQs(s.id).map(q => q.id), color: s.color, session: s };
  }
  if (exBySlug[key]) { const e = exBySlug[key]; return { key, title: e.name, eyebrow: t('examFile'), ids: e.items.map(i => i.id), nums: Object.fromEntries(e.items.map(i => [i.id, i.n])), color: e.color, exam: e }; }
  if (key === 'custom') {
    if (!st.custom || !Array.isArray(st.custom.ids)) return null;
    return { key: 'custom', title: st.custom.title || t('builderTitle'), eyebrow: t('builderEyebrow'), ids: st.custom.ids.filter(id => byId[id]), color: 'teal', custom: true, limitMs: st.custom.limitMs || 0 };
  }
  let ids;
  switch (key) {
    case 'marked': ids = Q.filter(q => st.m[q.id]).map(q => q.id); break;
    case 'wrong': ids = Q.filter(q => st.a[q.id] && !st.a[q.id].ok).map(q => q.id); break;
    case 'correct': ids = Q.filter(q => st.a[q.id] && st.a[q.id].ok).map(q => q.id); break;
    case 'unanswered': ids = Q.filter(q => !st.a[q.id]).map(q => q.id); break;
    case 'repeated': ids = Q.filter(q => q.exams.length >= 3).sort((a, b) => b.exams.length - a.exams.length || a.num - b.num).map(q => q.id); break;
    case 'all': ids = Q.map(q => q.id); break;
    default: return null;
  }
  return { key, title: kindTitle(key), eyebrow: t('myCollection'), ids, color: key === 'marked' ? 'mustard' : key === 'wrong' ? 'rust' : key === 'correct' ? 'teal' : 'navy', custom: true };
}

/* ---------- stats ---------- */
function statsFor(ids) {
  let ok = 0, no = 0;
  ids.forEach(id => { const a = st.a[id]; if (a) a.ok ? ok++ : no++; });
  return { total: ids.length, ok, no, left: ids.length - ok - no, done: ok + no };
}
const pct = (n, t0) => t0 ? Math.round(100 * n / t0) : 0;
const bar = (s) => `<div class="bar" aria-hidden="true"><i style="width:${pct(s.ok, s.total)}%"></i></div>`;
const markedCount = () => Object.keys(st.m).length;
const hasUserProgress = () => Object.keys(st.a).length > 0 || Object.keys(st.m).length > 0;
const metaSummary = (total, s) => isFa()
  ? `${fa(total)} سؤال · ${fa(s.done)} پاسخ‌داده‌شده · ${fa(s.ok)} درست · ${fa(s.no)} نادرست`
  : `${fa(total)} questions · ${fa(s.done)} answered · ${fa(s.ok)} correct · ${fa(s.no)} wrong`;
const ltr = s => '<bdi dir="ltr">' + s + '</bdi>';
const mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return fa(String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')); };
function fmtPace(ms) {
  const sec = Math.max(1, Math.round((ms || 0) / 1000));
  if (sec < 60) return fa(sec) + t('secUnit');
  const m = Math.floor(sec / 60), s = sec % 60;
  return fa(m) + ':' + fa(String(s).padStart(2, '0'));
}
const kbHintBar = () => `<div class="kb-hint no-print">${t('kbHintHtml')}</div>`;

/* ---------- card ---------- */
function ansBody(q, forceOpenLesson) {
  const lab = q.labels;
  const openLess = st.set.open || forceOpenLesson;
  let h = `<div class="ab"><p class="lbl">${t('detailedAnswer')} <span class="pill">${t('option')} ${lab[q.answer]}</span></p>${q.flag ? `<p class="flag">${q.flag}</p>` : ''}${q.explain}</div>`;
  if (q.lesson) h += `<details class="dd lesson"${openLess ? ' open' : ''}><summary>${t('lesson')}</summary>${q.lesson}</details>`;
  if (q.steps) h += `<details class="dd steps"><summary>${t('stepsSummary')}</summary>${q.steps}</details>`;
  return h;
}
function ansHTML(q, forceOpenLesson) {
  if (q.dupOf && byId[q.dupOf]) {
    const o = byId[q.dupOf];
    return `<div class="ansblk"><div class="dupnote"><p class="lbl">${t('answer')} <span class="pill">${t('option')} ${q.labels[q.answer]}</span></p>${q.dupNote.replace(/^<p[^>]*>|<\/p>$/g, '') ? '<p>' + q.dupNote.replace(/^\s*<p[^>]*>/, '').replace(/<\/p>\s*$/, '') + '</p>' : ''}</div>` +
      `<details class="dd steps" open><summary>${t('origQuestionSummary')}</summary>${ansBody(o, forceOpenLesson)}</details></div>`;
  }
  return `<div class="ansblk">${ansBody(q, forceOpenLesson)}</div>`;
}
const qLabel = q => `${sessById[q.session].eyebrow} · ${t('qShortPrefix')}${fa(q.num)}`;
function srcHTML(q) {
  let parts = '';
  if (q.exams.length) {
    const sep = isFa() ? '، ' : ', ';
    parts += `<div class="src"><span>${t('repeatedInExams')}</span>` + q.exams.map(e => {
      const sl = exSlugOf(e.name);
      return `<a class="ex" href="/e/${sl}">${esc(e.name)}${e.nums.length ? ` · ${t('qShortPrefix')}` + e.nums.map(fa).join(sep) : ''}</a>`;
    }).join('') + '</div>';
  }
  if (q.xrefs && q.xrefs.length) {
    parts += `<div class="related"><span>${t('relatedQuestions')}</span>` + q.xrefs.map(x => byId[x] ? `<a href="/q/${x}">${esc(qLabel(byId[x]))}</a>` : '').join('') + '</div>';
  }
  return parts;
}
function cardHTML(q, o) {
  o = o || {};
  const mode = o.mode || 'list';
  const inSaved = isSavedRoute() && mode === 'list';
  const showQ = !inSaved || savedCfg.incQ;
  const showNote = (!inSaved || savedCfg.incNote) && !isGuestMode();
  const forceAns = inSaved && (savedCfg.incAns || savedCfg.incLesson);
  const forceLesson = inSaved && savedCfg.incLesson;

  const a = st.a[q.id];
  let choice = null, revealed = false;
  if (mode === 'list') {
    if (a) { choice = a.c; revealed = true; }
    else if (peek.has(q.id) || forceAns) revealed = true;
  }
  else if (mode === 'run') { const c = st.draft && st.draft.ans[q.id]; choice = c === undefined ? null : c; }
  else if (mode === 'review') { choice = o.choice == null ? null : o.choice; revealed = true; }

  const sess = sessById[q.session];
  const marked = !isGuestMode() && !!st.m[q.id];
  const struckArr = (st.sk && st.sk[q.id]) || [];
  const qnum = o.qnum != null ? o.qnum : q.num;
  const label = o.label || (t('questionWord') + ' ' + fa(qnum));
  const short = q.opts.every(tx => strip(tx).length <= 26);
  const isKb = activeQId === q.id;
  const paceAttr = o.paceMs != null ? ` data-pace="${o.paceMs}"` : '';

  let h = `<article class="q g-${sess.color}${isKb ? ' kb-focus' : ''}" id="q-${q.id}" data-id="${q.id}" data-mode="${mode}" data-qnum="${esc(qnum)}" data-ss="${o.showSess ? 1 : 0}"${mode === 'review' ? ` data-choice="${choice == null ? '' : choice}"` : ''}${paceAttr}><div class="qcard">`;
  h += `<div class="qh"><h2 class="qn">${esc(label)}</h2>`;
  if (o.showSess && !q.full) h += `<a class="tagchip sess" href="/s/${sess.id}">${esc(sess.eyebrow)}</a>`;
  if (o.paceMs != null && o.paceMs > 0) h += `<span class="tagchip pace" title="${t('avgPaceStat')}">${ico('clock')} ${fmtPace(o.paceMs)}</span>`;
  h += `<span class="st"><button type="button" class="starbtn" data-act="mark" data-q="${q.id}" aria-pressed="${marked}" aria-label="${t('bookmarkAria')}" title="${t('bookmarkTitle')}">${ico('star')}</button></span></div>`;

  if (showQ) {
    h += `<p class="qt">${q.text}</p>`;
    h += `<div class="opts${short ? ' two' : ''}" role="group" aria-label="${t('optionsAria')}">` + q.opts.map((tx, i) => {
      const isStruck = !revealed && struckArr.indexOf(i) >= 0;
      let c = 'opt';
      if (revealed) { c += ' locked'; if (i === q.answer) c += ' key'; else if (i === choice) c += ' bad'; else c += ' dim'; }
      else { if (choice === i) c += ' sel'; if (isStruck) c += ' struck'; }
      const strikeBtn = !revealed
        ? `<button type="button" class="strike-btn" data-act="strike" data-q="${q.id}" data-i="${i}" title="${t('strikeOptTitle')}" aria-label="${t('strikeOptTitle')}" aria-pressed="${isStruck}">✕</button>`
        : '';
      return `<div class="${c}" role="button" tabindex="0" data-act="pick" data-q="${q.id}" data-i="${i}"${revealed ? ' aria-disabled="true"' : ''}><span class="L">${q.labels[i]}</span><span class="t">${tx}</span>${strikeBtn}</div>`;
    }).join('') + '</div>';
    if (mode === 'list') {
      h += `<div class="qfoot">`;
      if (!revealed) h += `<button type="button" class="btn sm alt" data-act="peek" data-q="${q.id}">${t('showAnswer')}</button>`;
      else if (a) h += `<span class="verdict ${a.ok ? 'ok' : 'no'}">${a.ok ? t('correct') : t('wrong')}</span><button type="button" class="btn sm alt" data-act="reset" data-q="${q.id}">${ico('redo')} ${t('retry')}</button>`;
      else if (!forceAns) h += `<button type="button" class="btn sm alt" data-act="reset" data-q="${q.id}">${ico('redo')} ${t('hideAnswer')}</button>`;
      h += `</div>`;
    }
  }
  if (mode === 'review') {
    h += `<div class="qfoot">` + (choice == null ? `<span class="verdict" style="background:var(--mustard);color:#0F1720">${t('unanswered')}</span>` : `<span class="verdict ${choice === q.answer ? 'ok' : 'no'}">${choice === q.answer ? t('correct') : t('wrong')}</span>`) + '</div>';
  }
  if (mode !== 'run') h += srcHTML(q);
  if (marked && mode !== 'run' && showNote) {
    h += `<div class="note"><textarea data-note="${q.id}" rows="2" placeholder="${t('notePlaceholder')}">${esc((st.m[q.id] && st.m[q.id].n) || '')}</textarea></div>`;
  }
  if (revealed) h += ansHTML(q, forceLesson);
  h += `</div></article>`;
  return h;
}
function rerender(id) {
  $$('.q[data-id="' + id + '"]').forEach(el => {
    const d = el.dataset, q = byId[id];
    const tmp = document.createElement('div');
    tmp.innerHTML = cardHTML(q, {
      mode: d.mode,
      qnum: d.qnum || q.num,
      showSess: d.ss === '1',
      choice: d.choice === '' || d.choice == null ? null : +d.choice,
      paceMs: d.pace != null && d.pace !== '' ? +d.pace : null
    });
    el.replaceWith(tmp.firstElementChild);
  });
}

/* ---------- list view (including unified Saved & Notes view) ---------- */
const LS = {};
function banner(r, extra) {
  return `<header class="opener g-${r.color}"><i class="d1"></i><i class="d2"></i><i class="d3"></i><i class="star"></i>
  <p class="eyebrow">${esc(r.eyebrow)}</p><h1>${esc(r.title)}</h1>${extra || ''}</header>`;
}
function viewList(key) {
  if (key === 'saved') key = 'marked';
  if ((key === 'marked' || key === 'custom') && isGuestMode()) {
    app.innerHTML = renderGuestLockedPage(key === 'custom' ? t('navBuilder') : t('navSaved')) + foot();
    return;
  }
  const r = resolve(key); if (!r) return notFound();
  const ls = LS[key] = LS[key] || { f: 'all', sort: 'orig', shown: 30 };
  const st0 = statsFor(r.ids);
  let ids = r.ids.slice();
  if (ls.sort === 'rep') ids.sort((a, b) => byId[b].exams.length - byId[a].exams.length);
  const flt = {
    all: () => true,
    notes: id => !!(st.m[id] && st.m[id].n && st.m[id].n.trim()),
    left: id => !st.a[id],
    ok: id => st.a[id] && st.a[id].ok,
    no: id => st.a[id] && !st.a[id].ok,
    mk: id => st.m[id]
  };
  if (!flt[ls.f]) ls.f = 'all';
  const cnt = k => ids.filter(flt[k]).length;
  const view = ids.filter(flt[ls.f]);
  const show = view.slice(0, ls.shown);
  const meta = metaSummary(r.ids.length, st0);
  let actBtns = '';
  if (!isGuestMode()) {
    actBtns += `<a class="btn" href="/e/${r.key}">${ico('exam')} ${t('timedExamSection')}</a>`;
  }
  if (st0.done > 0) actBtns += `<button type="button" class="btn alt" data-act="resetlist" data-key="${esc(r.key)}">${ico('redo')} ${t('resetListBtn')}</button>`;
  let h = banner(r, `<p class="meta">${meta}</p>${actBtns ? `<div class="actions">${actBtns}</div>` : ''}`);
  if (r.session && r.session.blurb) h += `<details class="blurb g-${r.color}"><summary>${t('aboutSession')}</summary>${r.session.blurb}</details>`;

  if (key === 'marked') {
    h += `<section class="print-ctrl" style="margin-bottom:1rem">
      <h3 style="margin:0 0 .45rem;font-size:.95rem">${t('savedDisplayHeading')}</h3>
      <div class="seg" style="margin:0">
        <label><input type="checkbox" data-saved-inc="incQ"${savedCfg.incQ ? ' checked' : ''}> ${t('savedIncQ')}</label>
        <label><input type="checkbox" data-saved-inc="incNote"${savedCfg.incNote ? ' checked' : ''}> ${t('savedIncNote')}</label>
        <label><input type="checkbox" data-saved-inc="incAns"${savedCfg.incAns ? ' checked' : ''}> ${t('savedIncAns')}</label>
        <label><input type="checkbox" data-saved-inc="incLesson"${savedCfg.incLesson ? ' checked' : ''}> ${t('savedIncLesson')}</label>
      </div>
    </section>`;
  }

  h += kbHintBar();
  const filterTabs = key === 'marked'
    ? [['all', t('fltAll')], ['notes', t('fltNotes')], ['left', t('fltLeft')], ['ok', t('fltOk')], ['no', t('fltNo')]]
    : (isGuestMode()
      ? [['all', t('fltAll')], ['left', t('fltLeft')], ['ok', t('fltOk')], ['no', t('fltNo')]]
      : [['all', t('fltAll')], ['left', t('fltLeft')], ['ok', t('fltOk')], ['no', t('fltNo')], ['mk', t('fltMk')]]);

  h += `<div class="chips" role="tablist">` + filterTabs.map(([k, lbl]) => `<button class="chip${ls.f === k ? ' on' : ''}" data-act="filter" data-k="${k}" data-key="${key}">${lbl}<span class="n">${fa(cnt(k))}</span></button>`).join('') +
    `<button class="chip${ls.sort === 'rep' ? ' on' : ''}" data-act="sort" data-key="${key}" title="${t('sortRepTitle')}">${t('sortRep')}</button></div>`;
  if (!view.length) h += `<div class="empty">${r.ids.length ? t('emptyFilter') : (key === 'marked' ? t('emptyMarked') : key === 'wrong' ? t('emptyWrong') : t('emptySection'))}</div>`;
  const showSess = !r.session;
  h += show.map(id => cardHTML(byId[id], { mode: 'list', showSess, qnum: r.nums && r.nums[id] < 999 ? r.nums[id] : byId[id].num })).join('');
  if (view.length > show.length) {
    const moreCnt = Math.min(30, view.length - show.length);
    const leftCnt = view.length - show.length;
    const moreTxt = isFa() ? `نمایش ${fa(moreCnt)} سؤال بیشتر (${fa(leftCnt)} باقی‌مانده)` : `Show ${fa(moreCnt)} more (${fa(leftCnt)} left)`;
    h += `<div class="more"><button class="btn alt" data-act="more" data-key="${key}">${moreTxt}</button></div>`;
  }
  app.innerHTML = h;
}

function refreshHeader() {
  const path = getPath();
  let key = null;
  if (isSavedRoute(path)) key = 'marked';
  else {
    const m = path.match(/^\/(?:list|s)\/([\w-]+)$/);
    if (!m) return;
    key = path.indexOf('/s/') === 0 ? 'session-' + m[1] : m[1];
  }
  const r = resolve(key); if (!r || !LS[key]) return;
  const flt = {
    all: () => true,
    notes: id => !!(st.m[id] && st.m[id].n && st.m[id].n.trim()),
    left: id => !st.a[id],
    ok: id => st.a[id] && st.a[id].ok,
    no: id => st.a[id] && !st.a[id].ok,
    mk: id => st.m[id]
  };
  $$('.chips .chip[data-k]').forEach(c => { const n = $('.n', c); if (n && flt[c.dataset.k]) n.textContent = fa(r.ids.filter(flt[c.dataset.k]).length); });
  const x = statsFor(r.ids), meta = $('.opener .meta');
  if (meta) meta.textContent = metaSummary(r.ids.length, x);
}

/* ---------- pages ---------- */
function notFound() { app.innerHTML = `<div class="empty"><h2>${t('pageNotFound')}</h2><p><a class="btn" href="/">${t('backHome')}</a></p></div>`; }
function sessGrid() {
  return `<div class="sgrid">` + S.map(s => {
    const ids = sessQs(s.id).map(q => q.id), x = statsFor(ids);
    const qCntTxt = isFa() ? `${fa(ids.length)} سؤال` : `${fa(ids.length)} questions`;
    const ansTxt = isFa()
      ? `${fa(x.done)} پاسخ‌داده‌شده${x.no ? ' · ' + fa(x.no) + ' نادرست' : ''}`
      : `${fa(x.done)} answered${x.no ? ' · ' + fa(x.no) + ' wrong' : ''}`;
    return `<a class="scard g-${s.color}" href="/s/${s.id}"><span class="sn">${esc(s.eyebrow)}</span><h3>${esc(s.title)}</h3>${bar(x)}<div class="row"><span>${qCntTxt}</span><span>${ansTxt}</span></div></a>`;
  }).join('') + `</div>`;
}
function examGrid() {
  return `<div class="examgrid">` + exams.map(e => {
    const ids = e.items.map(i => i.id), x = statsFor(ids);
    const at = st.att.filter(a => a.key === e.slug);
    const best = at.length ? Math.max.apply(null, at.map(a => scoreOf(a).pct)) : null;
    const rowLeft = isFa() ? `${fa(ids.length)} سؤال · ${fa(x.done)} پاسخ‌داده‌شده` : `${fa(ids.length)} questions · ${fa(x.done)} answered`;
    const rowRight = best == null ? '' : (isFa() ? `بهترین: ${fa(best)}٪` : `Best: ${fa(best)}%`);
    return `<a class="ecard g-${e.color}" href="/e/${e.slug}"><h3>${esc(e.name)}</h3><div class="sub">${t('examFile')}</div>${bar(x)}<div class="row"><span>${rowLeft}</span><span>${rowRight}</span></div></a>`;
  }).join('') + `</div>`;
}
function home() {
  const all = statsFor(Q.map(q => q.id));
  const compPct = pct(all.done, all.total);
  const leadTxt = isFa()
    ? `شامل <b>${fa(Q.length)} سؤال</b> در <b>${fa(S.length)} جلسه</b>، همراه با پاسخ تشریحی، درس‌نامه، دام‌های امتحانی، آزمون‌ساز شخصی و نشان‌گذاری.`
    : `Contains <b>${fa(Q.length)} questions</b> across <b>${fa(S.length)} sessions</b>, with detailed answers, lessons, exam traps, custom quiz builder and saved notes.`;
  const ansStatLbl = isFa()
    ? `پاسخ‌داده‌شده (${fa(compPct)}٪)`
    : `Answered (${fa(compPct)}%)`;
  const accVal = all.done ? fa(pct(all.ok, all.done)) + (isFa() ? '٪' : '%') : '—';
  const gaugeLbl = isFa() ? 'درصد تکمیل' : 'Completion';

  let h = `<section class="hero"><i class="sq1"></i><i class="sq2"></i><i class="dots"></i><i class="ring"></i><div class="in">
    <span class="kick">MEDICAL QnQ · QUESTIONS &amp; QUIZZES</span>
    <h1>${esc(COURSE.title)}<span>Medical QnQ</span></h1>
    <p class="lead">${leadTxt}</p>
    <div class="actions" style="display:flex;gap:.6rem;flex-wrap:wrap">
      <a class="btn" href="/sessions">${ico('list')} ${t('startWithSessions')}</a>
      <a class="btn teal" href="/builder">${ico('sliders')} ${t('navBuilder')}</a>
      <a class="btn alt" href="/exams">${ico('exam')} ${t('examFiles')}</a>
      <button type="button" class="btn rust" data-act="switchcourse">${t('switchCourse')}</button>
      <button type="button" class="btn red" data-act="logout">${t('logoutBtn')}</button>
    </div>
  </div></section>`;

  if (isGuestMode()) {
    const guestTxt = isFa()
      ? `<b>حالت مهمان (نسخه آزمایشی رایگان):</b> شما به <b>${fa(Q.length)} سؤال ثابت</b> از این درس دسترسی دارید. برای دسترسی به آزمون‌ساز، آزمون زمان‌دار، ذخیره سؤالات و کل بانک سؤال، با کد لایسنس ثبت‌نام کنید یا وارد حساب خود شوید.`
      : `<b>Guest Mode (Free Preview):</b> You have access to <b>${fa(Q.length)} fixed sample questions</b> in this course. Register with a license code or log in to unlock Quiz Builder, Timed Exams, Saved Questions & Notes.`;
    h += `<div class="resume" style="background:var(--mustard-s);box-shadow:4px 4px 0 var(--mustard)"><span>${guestTxt}</span><button type="button" class="btn sm teal" data-act="guest-auth">${t('guestLockLoginBtn')}</button></div>`;
  }
  if (hasUserProgress() && st.last && st.last !== '/') h += `<div class="resume"><span>${t('pickUpLeftOff')}</span><a class="btn sm" href="${esc(st.last)}">${ico('play', 1)} ${t('continueBtn')}</a></div>`;
  if (st.draft && !isGuestMode()) h += `<div class="resume" style="background:var(--rust-s);box-shadow:4px 4px 0 var(--rust)"><span>${t('unfinishedExamHome')} ${esc(st.draft.title)}</span><a class="btn sm rust" href="/run/${st.draft.key}">${t('resumeExam')}</a></div>`;
  h += `<div class="stats stats-home-5"><div class="stat g-navy"><div class="v">${fa(Q.length)}</div><div class="l">${t('questionsStat')}</div></div>
    <div class="stat g-teal"><div class="v">${fa(all.done)}</div><div class="l">${ansStatLbl}</div></div>
    <div class="stat g-mustard"><div class="v">${accVal}</div><div class="l">${t('accuracyStat')}</div></div>
    <div class="stat g-rust"><div class="v">${fa(markedCount())}</div><div class="l">${t('bookmarkedStat')}</div></div>
    ${renderArcGauge(compPct, all.done, all.total, gaugeLbl, 'g-teal')}</div>`;
  const rep = Q.filter(q => q.exams.length >= 3).length, trapN = Q.reduce((n, q) => n + q.traps.length, 0);
  h += `<div class="quick">
    <a class="qk g-teal" href="/builder">${ico('sliders')}${t('builderTitle')}<small>${t('builderSub')}</small></a>
    <a class="qk g-mustard" href="/saved">${ico('star')}${t('kindMarked')}<small>${fa(markedCount())} ${t('toReview')}</small></a>
    <a class="qk g-rust" href="/list/wrong">${ico('x')}${t('kindWrong')}<small>${fa(all.no)} ${t('questionsCountUnit')}</small></a>
    <a class="qk g-teal" href="/list/repeated">${ico('fire')}${t('kindRepeated')}<small>${fa(rep)} ${t('in3PlusExams')}</small></a>
    <a class="qk g-navy" href="/traps">${ico('bolt')}${t('examTraps')}<small>${fa(trapN)} ${t('notesUnit')}</small></a>
    <a class="qk g-ink" href="/list/unanswered">${ico('list')}${t('kindUnanswered')}<small>${fa(all.left)} ${t('questionsCountUnit')}</small></a></div>`;
  h += `<h2 class="sechead">${t('navSessions')}</h2>` + sessGrid();
  if (!isGuestMode()) {
    h += `<h2 class="sechead">${t('examFiles')} <a class="more" href="/exams">${t('fltAll')}</a></h2>` + examGrid();
  }
  h += foot();
  app.innerHTML = h;
}
const foot = () => isFa()
  ? `<p class="foot"><b>Medical QnQ</b> (بانک سؤالات و آزمون‌ها) · ${esc(COURSE.title)} · پیشرفت شما به‌صورت خودکار ذخیره و همگام‌سازی می‌شود.</p>`
  : `<p class="foot"><b>Medical QnQ</b> (Questions &amp; Quizzes) · ${esc(COURSE.title)} · Progress is automatically saved and synced.</p>`;
function sessionsPage() { app.innerHTML = `<h1 class="sechead" style="margin-top:0">${t('navSessions')}</h1>` + sessGrid() + foot(); }
function examsPage() {
  if (isGuestMode()) {
    app.innerHTML = renderGuestLockedPage(t('navExams')) + foot();
    return;
  }
  app.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex-wrap:wrap;margin-bottom:.6rem"><h1 class="sechead" style="margin:0">${t('examFiles')}</h1><a class="btn teal sm" href="/builder">${ico('sliders')} ${t('builderTitle')}</a></div><p style="margin:0 0 1rem">${t('examsPageIntro')}</p>` + examGrid() + foot();
}

/* ---------- custom quiz builder (/builder) ---------- */
const bldr = {
  sess: new Set(S.map(s => s.id)),
  type: 'all',
  count: 20,
  timeMode: 'auto',
  customMin: 20,
  shuffle: true
};
function bldrFilterFn(type) {
  switch (type) {
    case 'left': return q => !st.a[q.id];
    case 'wrong': return q => st.a[q.id] && !st.a[q.id].ok;
    case 'marked': return q => !!st.m[q.id];
    case 'wrong_left': return q => !st.a[q.id] || !st.a[q.id].ok;
    case 'wrong_marked': return q => (st.a[q.id] && !st.a[q.id].ok) || !!st.m[q.id];
    case 'repeated': return q => q.exams.length >= 3;
    default: return () => true;
  }
}
function getBldrPool(typeOverride) {
  const fn = bldrFilterFn(typeOverride || bldr.type);
  return Q.filter(q => bldr.sess.has(q.session) && fn(q));
}
function builderPage() {
  if (isGuestMode()) {
    app.innerHTML = renderGuestLockedPage(t('navBuilder')) + foot();
    return;
  }
  const pool = getBldrPool();
  const maxN = pool.length;
  if (bldr.count > maxN && maxN > 0) bldr.count = maxN;
  if (bldr.count < 1 && maxN > 0) bldr.count = Math.min(20, maxN);
  const chosenN = maxN ? Math.min(bldr.count, maxN) : 0;
  const effMin = bldr.timeMode === 'auto' ? chosenN : (bldr.timeMode === 'custom' ? Math.max(1, +bldr.customMin || chosenN) : 0);

  const types = [
    ['all', t('bldrTypeAll')],
    ['left', t('bldrTypeLeft')],
    ['wrong', t('bldrTypeWrong')],
    ['marked', t('bldrTypeMarked')],
    ['wrong_left', t('bldrTypeWrongLeft')],
    ['wrong_marked', t('bldrTypeWrongMarked')],
    ['repeated', t('bldrTypeRepeated')]
  ];

  let h = `<header class="opener g-teal"><i class="d1"></i><i class="d2"></i><i class="d3"></i><i class="star"></i>
    <p class="eyebrow">${t('builderEyebrow')}</p><h1>${t('builderTitle')}</h1><p class="meta">${t('builderIntro')}</p></header>`;

  // 1. Sessions
  h += `<section class="bldr-box"><h2><span>${t('bldrStepSessions')} (${fa(bldr.sess.size)}/${fa(S.length)})</span>
    <span style="display:flex;gap:.4rem"><button type="button" class="btn sm alt" data-act="bldr-sall">${t('bldrSelectAll')}</button><button type="button" class="btn sm alt" data-act="bldr-snone">${t('bldrClearAll')}</button></span></h2>
    <div class="bldr-sgrid">` + S.map(s => {
      const qs = sessQs(s.id);
      const checked = bldr.sess.has(s.id);
      const qTxt = isFa() ? `${fa(qs.length)} سؤال` : `${fa(qs.length)} questions`;
      return `<label class="bldr-scard"><input type="checkbox" data-bldr-sess="${esc(s.id)}"${checked ? ' checked' : ''}><span class="inf"><span class="ey">${esc(s.eyebrow)}</span><span class="ti">${esc(s.title)}</span><span class="cn">${qTxt}</span></span></label>`;
    }).join('') + `</div></section>`;

  // 2. Question Type
  h += `<section class="bldr-box"><h2>${t('bldrStepType')}</h2><div class="chips">` +
    types.map(([k, lbl]) => {
      const c = getBldrPool(k).length;
      return `<button type="button" class="chip${bldr.type === k ? ' on' : ''}" data-act="bldr-type" data-k="${k}">${lbl}<span class="n">${fa(c)}</span></button>`;
    }).join('') + `</div></section>`;

  // 3. Question Count
  const presets = [10, 20, 30, 50, maxN].filter((v, i, a) => v > 0 && v <= maxN && a.indexOf(v) === i);
  h += `<section class="bldr-box"><h2><span>${t('bldrStepCount')}</span><span class="stnote">${fa(maxN)} ${t('bldrMaxAvail')}</span></h2>
    <div class="chips">` + presets.map(n => `<button type="button" class="chip${chosenN === n ? ' on' : ''}" data-act="bldr-cnt" data-n="${n}">${n === maxN ? (isFa() ? `همه (${fa(n)})` : `All (${fa(n)})`) : fa(n)}</button>`).join('') + `</div>
    <div class="bldr-num-row">
      <input type="number" id="bldr-cnt-num" class="bldr-num-input" min="1" max="${Math.max(1, maxN)}" value="${chosenN}" ${maxN ? '' : 'disabled'}>
      <input type="range" id="bldr-cnt-range" style="flex:1;min-width:10rem;accent-color:var(--teal)" min="1" max="${Math.max(1, maxN)}" value="${chosenN}" ${maxN ? '' : 'disabled'}>
    </div></section>`;

  // 4. Time Limit & Shuffle
  h += `<section class="bldr-box"><h2>${t('bldrStepTime')}</h2>
    <div class="seg">
      <label><input type="radio" name="bldr-time" value="auto"${bldr.timeMode === 'auto' ? ' checked' : ''}> ${t('bldrTimeAuto')}</label>
      <label><input type="radio" name="bldr-time" value="free"${bldr.timeMode === 'free' ? ' checked' : ''}> ${t('bldrTimeFree')}</label>
      <label><input type="radio" name="bldr-time" value="custom"${bldr.timeMode === 'custom' ? ' checked' : ''}> ${t('bldrTimeCustom')}
        <input type="number" id="bldr-custom-min" class="bldr-num-input" style="width:4.2rem;height:1.9rem;font-size:.9rem" min="1" max="300" value="${bldr.customMin}">
      </label>
    </div>
    <div class="seg" style="margin-top:.6rem">
      <label><input type="checkbox" id="bldr-shuffle"${bldr.shuffle ? ' checked' : ''}> ${t('shuffleOrder')}</label>
    </div></section>`;

  // Summary & Launch
  if (!maxN) {
    h += `<div class="empty">${t('bldrNoMatch')}</div>`;
  } else {
    const sumTxt = isFa()
      ? `${fa(chosenN)} سؤال از ${fa(bldr.sess.size)} جلسه` + (effMin > 0 ? ` · زمان: ${fa(effMin)} دقیقه` : ' · بدون محدودیت زمان')
      : `${fa(chosenN)} questions from ${fa(bldr.sess.size)} session(s)` + (effMin > 0 ? ` · Time: ${fa(effMin)} min` : ' · Unlimited time');
    h += `<div class="bldr-summary">
      <div><div class="cnt-big">${sumTxt}</div></div>
      <div style="display:flex;gap:.6rem;flex-wrap:wrap">
        <button type="button" class="btn teal" data-act="bldr-launch" data-mode="timed">${ico('play', 1)} ${t('bldrStartTimed')}</button>
        <button type="button" class="btn alt" data-act="bldr-launch" data-mode="practice">${ico('list')} ${t('bldrStartPractice')}</button>
      </div>
    </div>`;
  }
  app.innerHTML = h + foot();
}
function launchCustomQuiz(mode) {
  if (isGuestMode()) { toast(t('guestLockToast')); return; }
  const pool = getBldrPool().map(q => q.id);
  if (!pool.length) return;
  let ids = pool.slice();
  if (bldr.shuffle) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  const n = Math.max(1, Math.min(ids.length, +bldr.count || 20));
  ids = ids.slice(0, n);
  const effMin = bldr.timeMode === 'auto' ? n : (bldr.timeMode === 'custom' ? Math.max(1, +bldr.customMin || n) : 0);
  const limitMs = effMin > 0 ? effMin * 60 * 1000 : 0;
  const title = isFa()
    ? `آزمون سفارشی (${fa(n)} سؤال · ${fa(bldr.sess.size)} جلسه)`
    : `Custom Quiz (${n} Qs · ${bldr.sess.size} sessions)`;
  st.custom = { key: 'custom', title, ids, limitMs };
  save();
  if (mode === 'practice') {
    delete LS['custom'];
    navTo('/list/custom');
  } else {
    startExam('custom', false, limitMs);
  }
}

/* ---------- landing / run / result ---------- */
function scoreOf(at) {
  let ok = 0, no = 0, blank = 0;
  at.order.forEach(id => { const c = at.ans[id]; if (c == null) blank++; else if (c === byId[id].answer) ok++; else no++; });
  const tot = at.order.length;
  return { ok, no, blank, tot, pct: pct(ok, tot) };
}
function viewLanding(key) {
  if (isGuestMode()) {
    app.innerHTML = renderGuestLockedPage(t('navExams')) + foot();
    return;
  }
  const r = resolve(key); if (!r) return notFound();
  const x = statsFor(r.ids);
  const at = st.att.filter(a => a.key === key).sort((a, b) => b.id - a.id);
  const dr = st.draft && st.draft.key === key ? st.draft : null;
  const metaTxt = `${fa(r.ids.length)} ${t('questionsCountUnit')}${r.exam ? t('origNumbering') : ''}`;
  const ansOfTxt = isFa() ? `پاسخ‌داده‌شده از ${fa(x.total)}` : `Answered of ${fa(x.total)}`;
  let h = banner(r, `<p class="meta">${metaTxt}</p>`);
  h += `<div class="stats"><div class="stat g-navy"><div class="v">${fa(x.done)}</div><div class="l">${ansOfTxt}</div></div><div class="stat g-teal"><div class="v">${fa(x.ok)}</div><div class="l">${t('correct')}</div></div><div class="stat g-rust"><div class="v">${fa(x.no)}</div><div class="l">${t('wrong')}</div></div><div class="stat g-mustard"><div class="v">${fa(x.left)}</div><div class="l">${t('leftStat')}</div></div></div>`;
  if (!r.ids.length) { app.innerHTML = h + `<div class="empty">${t('nothingToStart')}</div>`; return; }
  h += `<h2 class="sechead" style="margin-top:.4rem">${t('startHeading')}</h2>`;
  if (dr) {
    const drTxt = isFa()
      ? `یک آزمون ناتمام دارید (${fa(Object.keys(dr.ans).length)} از ${fa(dr.order.length)} پاسخ‌داده‌شده)`
      : `You have an unfinished exam (${fa(Object.keys(dr.ans).length)} of ${fa(dr.order.length)} answered)`;
    h += `<div class="resume" style="background:var(--rust-s);box-shadow:4px 4px 0 var(--rust)"><span>${drTxt}</span><a class="btn sm rust" href="/run/${key}">${t('resumeExam')}</a></div>`;
  }
  const pracHref = key === 'marked' ? '/saved' : `/list/${key}`;
  h += `<form id="startform"><div class="seg"><label><input type="checkbox" name="rand"> ${t('shuffleOrder')}</label></div>
  <div style="display:flex;gap:.7rem;flex-wrap:wrap"><button class="btn teal" type="submit" data-key="${key}">${ico('play', 1)} ${t('timedExamEnd')}</button><a class="btn alt" href="${pracHref}">${ico('list')} ${t('practiceInstant')}</a></div></form>`;
  if (at.length) {
    h += `<h2 class="sechead">${t('attemptHistory')}</h2><ul class="hist">` + at.map(a => {
      const s = scoreOf(a);
      const avgP = s.tot ? fmtPace(Math.round(a.dur / s.tot)) : '';
      return `<li><span class="sc">${fa(s.ok)}/${fa(s.tot)}</span><span>${fa(s.pct)}${isFa() ? '٪' : '%'}</span><span>${ltr(mmss(a.dur))}${avgP ? ` (${t('avgPaceStat')}: ${avgP})` : ''}</span><span style="color:var(--muted)">${ltr(new Date(a.id).toLocaleDateString(isFa() ? 'fa-IR' : 'en-GB'))}</span><a href="/r/${a.id}">${t('reportReview')}</a></li>`;
    }).join('') + '</ul>';
  }
  app.innerHTML = h + foot();
}
function startExam(key, rand, customLimitMs) {
  if (isGuestMode()) { toast(t('guestLockToast')); return; }
  const r = resolve(key); if (!r || !r.ids.length) return;
  let order = r.ids.slice();
  if (rand) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const limitMs = customLimitMs != null ? customLimitMs : (r.limitMs || 0);
  st.draft = { key, title: r.title, t0: Date.now(), ans: {}, qtime: {}, limitMs, order, nums: r.nums || null };
  save(); navTo('/run/' + key);
}
let timerI, lastRunTick = 0;
function getCurrentRunQId() {
  const d = st.draft;
  if (!d || !d.order.length) return null;
  if (activeQId && d.order.indexOf(activeQId) >= 0) {
    const el = document.getElementById('q-' + activeQId);
    if (el) {
      const rc = el.getBoundingClientRect();
      if (rc.bottom > 70 && rc.top < window.innerHeight - 60) return activeQId;
    }
  }
  const cards = $$('.q[data-id]');
  for (const c of cards) {
    const rc = c.getBoundingClientRect();
    if (rc.bottom > 100) return c.dataset.id;
  }
  return d.order[0];
}
function recordRunPacing() {
  const d = st.draft;
  if (!d) return;
  const now = Date.now();
  const dt = lastRunTick ? Math.min(4000, Math.max(0, now - lastRunTick)) : 0;
  lastRunTick = now;
  if (dt > 0 && !document.hidden) {
    const qid = getCurrentRunQId();
    if (qid) {
      d.qtime = d.qtime || {};
      d.qtime[qid] = (d.qtime[qid] || 0) + dt;
    }
  }
}
function viewRun(key) {
  if (isGuestMode()) {
    app.innerHTML = renderGuestLockedPage(t('navExams')) + foot();
    return;
  }
  const d = st.draft;
  if (!d || d.key !== key) { navTo('/e/' + key, true); return; }
  d.qtime = d.qtime || {};
  const r = resolve(key);
  const initElapsed = Date.now() - d.t0;
  const initTimerTxt = d.limitMs > 0 ? mmss(Math.max(0, d.limitMs - initElapsed)) : mmss(initElapsed);
  let h = `<div class="runbar"><span class="timer" id="timer">${initTimerTxt}</span><span class="prog" id="prog"></span><button class="btn sm rust" data-act="finish">${t('finishSeeResults')}</button></div>`;
  h += kbHintBar();
  h += `<div class="navgrid" id="navgrid"></div>`;
  h += d.order.map((id, i) => cardHTML(byId[id], { mode: 'run', qnum: i + 1, showSess: false })).join('');
  h += `<div class="more"><button class="btn rust" data-act="finish">${t('finishSeeResults')}</button></div>`;
  app.innerHTML = `<h1 class="sechead" style="margin-top:0">${esc(r ? r.title : d.title)}</h1>` + h;
  updateRun();
  lastRunTick = Date.now();
  timerI = setInterval(() => {
    recordRunPacing();
    const tm = $('#timer');
    if (!tm || !st.draft) return;
    const elapsed = Date.now() - d.t0;
    if (d.limitMs > 0) {
      const rem = Math.max(0, d.limitMs - elapsed);
      tm.textContent = mmss(rem);
      tm.classList.toggle('warn', rem < 60000);
      if (rem <= 0) finishExam(true);
    } else {
      tm.textContent = mmss(elapsed);
    }
  }, 1000);
}
function updateRun() {
  const d = st.draft; if (!d) return;
  const n = Object.keys(d.ans).length;
  const p = $('#prog');
  if (p) p.textContent = isFa() ? `${fa(n)} از ${fa(d.order.length)} پاسخ‌داده‌شده` : `${fa(n)} of ${fa(d.order.length)} answered`;
  const g = $('#navgrid'); if (g) g.innerHTML = d.order.map((id, i) => `<button type="button" data-jump="${id}" class="${d.ans[id] != null ? 'done' : ''}${st.m[id] ? ' mk' : ''}">${fa(i + 1)}</button>`).join('');
}
function finishExam(force) {
  const d = st.draft; if (!d) return;
  recordRunPacing();
  const left = d.order.length - Object.keys(d.ans).length;
  const msg = isFa() ? `به ${fa(left)} سؤال پاسخ نداده‌اید. آزمون پایان یابد؟` : `${left} question(s) unanswered. Finish the exam?`;
  if (!force && left > 0 && !confirm(msg)) return;
  const at = { id: Date.now(), key: d.key, title: d.title, dur: Date.now() - d.t0, ans: d.ans, qtime: d.qtime || {}, order: d.order };
  st.att.push(at); if (st.att.length > 60) st.att.shift();
  d.order.forEach(id => { const c = d.ans[id]; if (c == null) return; const prev = st.a[id] || {}; const ok = c === byId[id].answer; st.a[id] = { c, ok, t: at.id, wr: (prev.wr || 0) + (ok ? 0 : 1) }; });
  st.draft = null; save();
  syncProgressToServer(false);
  navTo('/r/' + at.id);
}
function viewResult(id) {
  if (isGuestMode()) {
    app.innerHTML = renderGuestLockedPage(t('navExams')) + foot();
    return;
  }
  const at = st.att.find(a => String(a.id) === String(id)); if (!at) return notFound();
  const s = scoreOf(at);
  const ls = LS['r' + id] = LS['r' + id] || { all: false };
  const by = {};
  at.order.forEach(q => { if (!byId[q]) return; const se = byId[q].session; by[se] = by[se] || { ok: 0, no: 0, blank: 0, tot: 0 }; by[se].tot++; const c = at.ans[q]; if (c == null) by[se].blank++; else if (c === byId[q].answer) by[se].ok++; else by[se].no++; });
  const rTitle = (resolve(at.key) || {}).title || at.title;
  const avgMs = s.tot ? Math.round(at.dur / s.tot) : 0;
  const resMeta = isFa()
    ? `${fa(s.ok)} پاسخ درست از ${fa(s.tot)} · ${ltr(mmss(at.dur))} · میانگین هر سؤال: ${fmtPace(avgMs)} · ${ltr(new Date(at.id).toLocaleDateString('fa-IR'))}`
    : `${fa(s.ok)} correct of ${fa(s.tot)} · ${ltr(mmss(at.dur))} · Avg/Q: ${fmtPace(avgMs)} · ${ltr(new Date(at.id).toLocaleDateString('en-GB'))}`;
  const retakeHref = at.key === 'custom' ? '/builder' : `/e/${at.key}`;
  let h = `<header class="opener g-${s.pct >= 60 ? 'teal' : s.pct >= 40 ? 'mustard' : 'rust'}"><i class="d1"></i><i class="d2"></i><i class="d3"></i><p class="eyebrow">${t('resultsEyebrow')}</p><h1>${esc(rTitle)}</h1><div class="bigscore">${fa(s.pct)}${isFa() ? '٪' : '%'}</div><p class="meta">${resMeta}</p>
  <div class="actions"><a class="btn" href="${retakeHref}">${ico('redo')} ${t('retake')}</a><button class="btn alt" data-act="markwrong" data-att="${at.id}">${ico('star')} ${t('bookmarkMistakes')}</button></div></header>`;
  h += `<div class="score five"><div class="stat g-teal"><div class="v">${fa(s.ok)}</div><div class="l">${t('correct')}</div></div><div class="stat g-rust"><div class="v">${fa(s.no)}</div><div class="l">${t('wrong')}</div></div><div class="stat g-mustard"><div class="v">${fa(s.blank)}</div><div class="l">${t('unanswered')}</div></div><div class="stat g-navy"><div class="v">${ltr(mmss(at.dur))}</div><div class="l">${t('timeStat')}</div></div><div class="stat g-ink"><div class="v">${fmtPace(avgMs)}</div><div class="l">${t('avgPaceStat')}</div></div></div>`;
  h += `<h2 class="sechead" style="margin-top:.4rem">${t('perfBySession')}</h2><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>${t('tblSession')}</th><th>${t('tblCorrect')}</th><th>${t('tblWrong')}</th><th>${t('tblBlank')}</th><th class="barcell">${t('tblScore')}</th></tr></thead><tbody>` +
    Object.keys(by).sort((a, b) => S.findIndex(x => x.id === a) - S.findIndex(x => x.id === b)).map(k => { const b = by[k], se = sessById[k]; return `<tr><td><a class="xref" href="/s/${k}">${esc(se.eyebrow)} · ${esc(se.title)}</a></td><td>${fa(b.ok)}</td><td>${fa(b.no)}</td><td>${fa(b.blank)}</td><td><div class="bar"><i style="width:${pct(b.ok, b.tot)}%"></i></div></td></tr>`; }).join('') + `</tbody></table></div>`;
  h += `<h2 class="sechead">${t('reviewHeading')}</h2><div class="navgrid">` + at.order.map((qid, i) => {
    if (!byId[qid]) return '';
    const c = at.ans[qid];
    const cls = c == null ? 'blank' : (c === byId[qid].answer ? 'ok' : 'no');
    return `<button type="button" data-jump="${qid}" class="${cls}">${fa(i + 1)}</button>`;
  }).join('') + '</div>';
  h += `<div class="chips"><button class="chip${!ls.all ? ' on' : ''}" data-act="rall" data-id="${id}" data-v="0">${t('mistakesBlanksOnly')}<span class="n">${fa(s.no + s.blank)}</span></button><button class="chip${ls.all ? ' on' : ''}" data-act="rall" data-id="${id}" data-v="1">${t('fltAll')}<span class="n">${fa(s.tot)}</span></button></div>`;
  at.order.forEach((qid, i) => {
    if (!byId[qid]) return;
    const c = at.ans[qid]; if (!ls.all && c === byId[qid].answer) return;
    const paceMs = at.qtime && at.qtime[qid] ? at.qtime[qid] : null;
    h += cardHTML(byId[qid], { mode: 'review', choice: c, qnum: i + 1, showSess: true, paceMs });
  });
  app.innerHTML = h + foot();
}
function viewSingle(id) {
  const q = byId[id]; if (!q) return notFound();
  const sib = q.full ? Q.filter(x => x.full).sort(byNum) : sessQs(q.session);
  const i = sib.findIndex(x => x.id === id);
  const sess = sessById[q.session];
  let h = `<p><a class="xref" href="/s/${q.session}">${t('backArrow')} ${esc(sess.eyebrow)} · ${esc(sess.title)}</a></p>`;
  h += kbHintBar();
  h += cardHTML(q, { mode: 'list', showSess: true });
  h += `<div style="display:flex;justify-content:space-between;gap:.6rem;margin-top:1rem">${i > 0 ? `<a class="btn alt" id="single-prev" href="/q/${sib[i - 1].id}">${t('prevBtn')}</a>` : '<span></span>'}${i < sib.length - 1 ? `<a class="btn" id="single-next" href="/q/${sib[i + 1].id}">${t('nextBtn')}</a>` : ''}</div>`;
  app.innerHTML = h;
}

/* ---------- traps ---------- */
let trapF = 'all', trapShown = 30;
function trapsPage() {
  const items = [];
  Q.forEach(q => q.traps.forEach(trp => items.push({ q, t: trp })));
  const withTrap = S.filter(s => items.some(x => x.q.session === s.id));
  const view = items.filter(x => trapF === 'all' || x.q.session === trapF);
  const qSetSize = new Set(items.map(x => x.q.id)).size;
  const metaTxt = isFa()
    ? `${fa(items.length)} نکته از ${fa(qSetSize)} سؤال — نکاتی که معمولاً داوطلبان در آن‌ها به دام می‌افتند.`
    : `${fa(items.length)} notes from ${fa(qSetSize)} questions — the things people usually get wrong.`;
  let h = `<header class="opener g-rust"><i class="d1"></i><i class="d2"></i><i class="d3"></i><p class="eyebrow">${t('quickReview')}</p><h1>${t('examTraps')}</h1><p class="meta">${metaTxt}</p></header>`;
  h += `<div class="chips"><button class="chip${trapF === 'all' ? ' on' : ''}" data-act="tf" data-k="all">${t('fltAll')}<span class="n">${fa(items.length)}</span></button>` + withTrap.map(s => `<button class="chip${trapF === s.id ? ' on' : ''}" data-act="tf" data-k="${s.id}">${esc(s.eyebrow)}<span class="n">${fa(items.filter(x => x.q.session === s.id).length)}</span></button>`).join('') + '</div>';
  h += view.slice(0, trapShown).map(({ q, t: trp }) => `<div class="trapitem g-${sessById[q.session].color}"><div class="trap"><span class="tag">${t('examTrapTag')}</span>${trp.replace(/^<span class="tag">[^<]*<\/span>/, '')}</div><div class="qtt">${esc(qLabel(q))} — ${esc(strip(q.text).slice(0, 110))}… <a class="xref" href="/q/${q.id}">${t('goToQuestion')}</a></div></div>`).join('');
  if (view.length > trapShown) {
    const left = view.length - trapShown;
    const moreTxt = isFa() ? `نمایش بیشتر (${fa(left)} باقی‌مانده)` : `Show more (${fa(left)} left)`;
    h += `<div class="more"><button class="btn alt" data-act="tmore">${moreTxt}</button></div>`;
  }
  app.innerHTML = h;
}

/* ---------- search ---------- */
let IDX = null;
const normS = s => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ۀ/g, 'ه').replace(/‌/g, ' ').replace(/[۰-۹]/g, d => FA.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).toLowerCase();
function buildIdx() {
  IDX = Q.map(q => {
    const f = { t: strip(q.text + ' ' + q.opts.join(' ')), e: strip(q.explain + ' ' + q.flag), l: strip(q.lesson + ' ' + q.steps) };
    return { q, f, n: { t: normS(f.t), e: normS(f.e), l: normS(f.l) } };
  });
}
function hl(raw, norm, toks, from, len) {
  const s = Math.max(0, from - 40), e = Math.min(raw.length, from + len + 80);
  const seg = raw.slice(s, e), ns = norm.slice(s, e);
  const spans = [];
  toks.forEach(tk => { let i = 0; while ((i = ns.indexOf(tk, i)) >= 0) { spans.push([i, i + tk.length]); i += tk.length; } });
  spans.sort((a, b) => a[0] - b[0]);
  let out = '', p = 0;
  spans.forEach(([a, b]) => { if (a < p) return; out += esc(seg.slice(p, a)) + '<mark>' + esc(seg.slice(a, b)) + '</mark>'; p = b; });
  return (s > 0 ? '… ' : '') + out + esc(seg.slice(p)) + (e < raw.length ? ' …' : '');
}
function viewSearch(qs) {
  qs = (qs || '').trim();
  const box = $('#sq'); if (box && document.activeElement !== box) box.value = qs;
  let h = `<h1 class="sechead" style="margin-top:0">${t('searchHeading')}</h1>`;
  if (!qs) { app.innerHTML = h + `<div class="empty">${t('searchEmpty')}</div>`; return; }
  if (!IDX) buildIdx();
  const toks = normS(qs).split(/\s+/).filter(Boolean);
  const res = [];
  IDX.forEach(x => {
    let sc = 0, where = null, pos = 0;
    for (const [k, w] of [['t', 5], ['e', 3], ['l', 1]]) {
      const n = x.n[k];
      if (toks.every(tk => n.indexOf(tk) >= 0)) { sc += w; if (!where) { where = k; pos = n.indexOf(toks[0]); } }
    }
    if (!sc) {
      const all = x.n.t + ' ' + x.n.e + ' ' + x.n.l;
      if (toks.every(tk => all.indexOf(tk) >= 0)) { sc = 0.5; for (const k of ['t', 'e', 'l']) { const p = x.n[k].indexOf(toks[0]); if (p >= 0) { where = k; pos = p; break; } } }
    }
    if (sc) res.push({ x, sc, where: where || 't', pos });
  });
  res.sort((a, b) => b.sc - a.sc || a.x.q.id.localeCompare(b.x.q.id, 'en', { numeric: true }));
  h += `<p>${isFa() ? `${fa(res.length)} نتیجه برای «${esc(qs)}»` : `${fa(res.length)} results for “${esc(qs)}”`}</p>`;
  h += res.slice(0, 60).map(r => {
    const q = r.x.q, f = r.x.f[r.where], n = r.x.n[r.where];
    const where = { t: t('whereQ'), e: t('whereA'), l: t('whereL') }[r.where];
    return `<a class="hit g-${sessById[q.session].color}" href="/q/${q.id}"><b>${esc(qLabel(q))}</b> <span style="color:var(--muted);font-size:.8rem">${where}</span><div class="qtt" style="font-size:.9rem">${esc(strip(q.text).slice(0, 120))}</div><div class="snip">${hl(f, n, toks, r.pos, toks[0].length)}</div></a>`;
  }).join('');
  if (res.length > 60) h += `<p class="stnote">${t('first60Note')}</p>`;
  app.innerHTML = h;
}

/* ---------- student dashboard ---------- */
let dashProfileCache = null;

function computeDashboardStats() {
  const totalQ = Q.length;
  let answered = 0, correct = 0, wrong = 0;
  let repTotal = 0, repOk = 0, repAns = 0;
  Q.forEach(q => {
    const isRep = q.exams && q.exams.length >= 3;
    if (isRep) repTotal++;
    const a = st.a[q.id];
    if (a) {
      answered++;
      if (isRep) repAns++;
      if (a.ok) {
        correct++;
        if (isRep) repOk++;
      } else {
        wrong++;
      }
    }
  });
  const unanswered = Math.max(0, totalQ - answered);
  const accuracy = answered ? Math.round((correct / answered) * 100) : 0;
  const completion = totalQ ? Math.round((answered / totalQ) * 100) : 0;
  const savedCount = markedCount();
  const notesWritten = Object.keys(st.m).filter(k => byId[k] && st.m[k] && st.m[k].n && st.m[k].n.trim()).length;

  // Non-redundant stats for Active Course Performance card:
  // 1. Net Score with -1/3 penalty (standard Iranian medical exam formula)
  const netScorePct = answered > 0
    ? Math.max(-33, Math.round(((correct - (wrong / 3)) / answered) * 100))
    : null;
  // 2. High-yield (3+ exams repeated) mastery
  const repPct = repTotal > 0 ? Math.round((repOk / repTotal) * 100) : 0;

  // Exam attempts stats
  const examCount = st.att.length;
  let totalExamScore = 0, totalPacedMs = 0, totalPacedQ = 0;
  st.att.forEach(at => {
    const tot = at.order.length || 1;
    let ok = 0;
    at.order.forEach(qid => { if (byId[qid] && at.ans[qid] === byId[qid].answer) ok++; });
    totalExamScore += Math.round((ok / tot) * 100);
    const durMs = at.dur || (at.sec ? at.sec * 1000 : 0);
    if (durMs && tot) {
      totalPacedMs += durMs;
      totalPacedQ += tot;
    }
  });
  const avgExamScore = examCount ? Math.round(totalExamScore / examCount) : null;
  const avgPaceSec = totalPacedQ ? Math.round((totalPacedMs / totalPacedQ) / 1000) : null;

  // Session mastery breakdown
  const sessStats = S.map(s => {
    const qs = Q.filter(q => q.session === s.id);
    let ans = 0, ok = 0, wr = 0;
    qs.forEach(q => {
      const a = st.a[q.id];
      if (a) { ans++; if (a.ok) ok++; else wr++; }
    });
    const acc = ans ? Math.round((ok / ans) * 100) : null;
    const comp = qs.length ? Math.round((ans / qs.length) * 100) : 0;
    return { s, total: qs.length, ans, ok, wr, left: qs.length - ans, acc, comp };
  });

  // Compute Overall Performance across ALL enrolled courses (combining localStorage + server allCoursesSummary)
  let allowedSlugs = [];
  if (dashProfileCache && Array.isArray(dashProfileCache.allowedCourses) && dashProfileCache.allowedCourses.length) {
    allowedSlugs = dashProfileCache.allowedCourses.slice();
  } else {
    try {
      const raw = JSON.parse(localStorage.getItem('qb_allowed_courses') || '[]');
      if (Array.isArray(raw)) allowedSlugs = raw.map(x => typeof x === 'string' ? x : (x && x.slug ? x.slug : '')).filter(Boolean);
    } catch (e) {}
  }
  if (allowedSlugs.indexOf(COURSE.slug) === -1) allowedSlugs.push(COURSE.slug);

  const serverAll = (dashProfileCache && dashProfileCache.allCoursesSummary) || COURSE.allCoursesSummary || null;
  const serverByCourse = {};
  if (serverAll && Array.isArray(serverAll.byCourse)) {
    serverAll.byCourse.forEach(c => { if (c && c.course) serverByCourse[c.course] = c; });
  }

  let ovTotalQ = 0, ovAnswered = 0, ovCorrect = 0, ovWrong = 0, ovSaved = 0, ovNotes = 0, ovExams = 0;
  allowedSlugs.forEach(slug => {
    if (slug === COURSE.slug) {
      ovTotalQ += totalQ;
      ovAnswered += answered;
      ovCorrect += correct;
      ovWrong += wrong;
      ovSaved += savedCount;
      ovNotes += notesWritten;
      ovExams += examCount;
    } else {
      let loc = null;
      try { loc = JSON.parse(localStorage.getItem('qbank_v1_' + slug) || 'null'); } catch (e) {}
      const srv = serverByCourse[slug];
      if (loc && loc.a && Object.keys(loc.a).length >= (srv ? srv.answered : 0)) {
        const aKeys = Object.keys(loc.a);
        let cOk = 0, cWr = 0;
        aKeys.forEach(k => { if (loc.a[k] && loc.a[k].ok) cOk++; else cWr++; });
        const mKeys = Object.keys(loc.m || {});
        const nCnt = mKeys.filter(k => loc.m[k] && loc.m[k].n && String(loc.m[k].n).trim()).length;
        ovTotalQ += (srv && srv.totalQuestions) ? srv.totalQuestions : Math.max(aKeys.length, 50);
        ovAnswered += aKeys.length;
        ovCorrect += cOk;
        ovWrong += cWr;
        ovSaved += mKeys.length;
        ovNotes += nCnt;
        ovExams += Array.isArray(loc.att) ? loc.att.length : 0;
      } else if (srv) {
        ovTotalQ += srv.totalQuestions || 0;
        ovAnswered += srv.answered || 0;
        ovCorrect += srv.correct || 0;
        ovWrong += srv.wrong || 0;
        ovSaved += srv.saved || 0;
        ovNotes += srv.notes || 0;
        ovExams += srv.examsCount || 0;
      }
    }
  });
  if (ovTotalQ < totalQ) ovTotalQ = totalQ;
  const ovCompletion = ovTotalQ ? Math.round((ovAnswered / ovTotalQ) * 100) : 0;
  const ovAccuracy = ovAnswered ? Math.round((ovCorrect / ovAnswered) * 100) : 0;

  return {
    totalQ, answered, correct, wrong, unanswered, accuracy, completion,
    savedCount, notesWritten, examCount, avgExamScore, avgPaceSec,
    netScorePct, repTotal, repOk, repAns, repPct,
    sessStats,
    overall: {
      coursesCount: allowedSlugs.length,
      totalQ: ovTotalQ,
      answered: ovAnswered,
      correct: ovCorrect,
      wrong: ovWrong,
      saved: ovSaved,
      notes: ovNotes,
      exams: ovExams,
      completion: ovCompletion,
      accuracy: ovAccuracy
    }
  };
}

function renderDashboardContent() {
  const d = computeDashboardStats();
  const ov = d.overall;
  const isGuest = isGuestMode();
  const prof = dashProfileCache || (() => {
    try { return JSON.parse(localStorage.getItem('qb_student_profile') || 'null'); } catch (e) { return null; }
  })();
  const pwHelper = window.QB_PW_FIELD_HTML || ((id, name, ph) => `<input id="${id}" name="${name}" type="password" placeholder="${ph}">`);

  const netScoreTxt = d.netScorePct !== null
    ? `${fa(d.netScorePct)}${isFa() ? '٪' : '%'}`
    : (isFa() ? 'هنوز پاسخی ثبت نشده' : 'No answers yet');
  const repMasteryTxt = d.repTotal > 0
    ? `${fa(d.repOk)} / ${fa(d.repTotal)} (${fa(d.repPct)}${isFa() ? '٪' : '%'})`
    : '—';

  let profileSectionHtml = '';
  if (isGuest) {
    profileSectionHtml = `
      <div class="dash-card" style="margin-top:1.1rem;border-color:var(--mustard)">
        <h3>${ico('user')} ${t('dashProfileHeading')}</h3>
        <p class="stnote" style="margin-bottom:.9rem">${t('dashGuestNotice')}</p>
        <div style="display:flex;gap:.6rem;flex-wrap:wrap">
          <button type="button" class="btn rust" data-act="switchcourse">${t('switchCourse')}</button>
          <button type="button" class="btn teal" data-act="guest-auth">${t('guestLockLoginBtn')}</button>
        </div>
      </div>
    `;
  } else {
    const prevCurPass = $('#dp-curpass') ? $('#dp-curpass').value : '';
    const prevNewPass = $('#dp-newpass') ? $('#dp-newpass').value : '';
    const prevConfPass = $('#dp-confpass') ? $('#dp-confpass').value : '';

    const u = (prof && prof.user) || {
      universityId: (prof && prof.username) || localStorage.getItem('qb_uni_id') || localStorage.getItem('qb_saved_user') || '—',
      fullName: (prof && prof.fullName) || localStorage.getItem('qb_saved_fullname') || '',
      major: (prof && prof.major) || localStorage.getItem('qb_saved_major') || '',
      term: (prof && prof.term) || localStorage.getItem('qb_saved_term') || '',
      referralCode: (prof && prof.referralCode) || '',
      myReferralCode: (prof && prof.myReferralCode) || COURSE.myReferralCode || localStorage.getItem('qb_my_ref_code') || '—',
      referredCount: (prof && prof.referredCount != null) ? prof.referredCount : (COURSE.referredCount || 0)
    };
    const myRefCode = u.myReferralCode || (prof && prof.myReferralCode) || COURSE.myReferralCode || localStorage.getItem('qb_my_ref_code') || '—';
    const refCnt = u.referredCount != null ? u.referredCount : ((prof && prof.referredCount != null) ? prof.referredCount : (COURSE.referredCount || 0));
    const rawDev = (prof && prof.deviceReset) || { canReset: true, daysRemaining: 0, lastDeviceReset: null };
    const dev = {
      canReset: rawDev.canReset !== undefined ? !!rawDev.canReset : (rawDev.canResetDevice !== undefined ? !!rawDev.canResetDevice : true),
      daysRemaining: rawDev.daysRemaining !== undefined ? rawDev.daysRemaining : (rawDev.daysLeft || 0),
      lastDeviceReset: rawDev.lastDeviceReset || rawDev.lastResetAt || null
    };
    const regDev = (prof && prof.registeredDevice) || (rawDev && rawDev.registeredDevice) || COURSE.registeredDevice || null;
    const allowedCourses = (prof && prof.allowedCourses) || [];

    const coursesBadges = allowedCourses.length
      ? allowedCourses.map(slugItem => {
          const slug = typeof slugItem === 'string' ? slugItem : (slugItem && slugItem.slug ? slugItem.slug : '');
          const info = window.QB_PARSE_COURSE_SLUG ? window.QB_PARSE_COURSE_SLUG(slug) : { course: slug, uni: '', lang: '' };
          const isCur = slug === COURSE.slug;
          return `<span class="tag ${isCur ? 'teal' : 'gold'}" style="padding:.25rem .55rem;font-size:.78rem">${esc(info.course)}${info.uni ? ' · ' + esc(info.uni) : ''}${isCur ? (isFa() ? ' (فعال)' : ' (Active)') : ''}</span>`;
        }).join(' ')
      : `<span class="tag teal">${esc(COURSE.title)}</span>`;

    const curDevLabel = regDev && regDev.deviceLabel
      ? esc(regDev.deviceLabel)
      : (window.QB_GET_DEVICE_ID ? (isFa() ? 'مرورگر فعلی شما' : 'Current Browser') : t('dashDeviceNone'));
    const curDevId = (regDev && regDev.deviceId) || (window.QB_GET_DEVICE_ID ? window.QB_GET_DEVICE_ID() : '—');
    const curDevMeta = regDev && regDev.lastSeen
      ? `${regDev.ip ? `IP: ${esc(regDev.ip)} · ` : ''}${esc(regDev.lastSeen)}`
      : '';

    profileSectionHtml = `
      <div class="dash-grid">
        <div class="dash-card">
          <h3>${ico('user')} ${t('dashProfileHeading')}</h3>
          <form id="dash-profile-form" autocomplete="on">
            <div class="dash-field">
              <label>${isFa() ? 'شماره دانشجویی (نام کاربری ثابت)' : 'University ID (Username)'}</label>
              <input type="text" value="${esc(u.universityId || u.username || localStorage.getItem('qb_uni_id') || localStorage.getItem('qb_saved_user') || '')}" disabled>
            </div>
            <div class="dash-field">
              <label for="dp-fullname">${t('dashFullName')}</label>
              <input id="dp-fullname" name="fullName" type="text" value="${esc(u.fullName || '')}" placeholder="${isFa() ? 'نام و نام خانوادگی' : 'Full Name'}" required>
            </div>
            <div class="form-row-2">
              <div class="dash-field">
                <label for="dp-major">${t('dashMajor')}</label>
                <input id="dp-major" name="major" type="text" value="${esc(u.major || '')}" placeholder="${isFa() ? 'مثلاً پزشکی' : 'e.g. Medicine'}" required>
              </div>
              <div class="dash-field">
                <label for="dp-term">${t('dashTerm')}</label>
                <input id="dp-term" name="term" type="text" inputmode="numeric" pattern="[0-9]*" data-numeric-only="1" value="${esc(String(u.term || '').replace(/[^0-9]/g, ''))}" placeholder="${isFa() ? 'مثلاً 5' : 'e.g. 5'}" required>
              </div>
            </div>
            <div class="dash-field">
              <label for="dp-ref">${t('dashReferral')}</label>
              <input id="dp-ref" name="referralCode" type="text" value="${esc(u.referralCode || '')}" placeholder="${isFa() ? 'کد معرف (اختیاری)' : 'Optional referral code'}">
            </div>

            <hr style="border:0;border-top:1px dashed var(--line);margin:.9rem 0">
            <div class="dash-field">
              <label for="dp-curpass">${t('dashCurPass')}</label>
              ${pwHelper('dp-curpass', 'currentPassword', isFa() ? 'رمز عبور فعلی' : 'Current Password', 'current-password', false, prevCurPass)}
            </div>
            <div class="dash-field">
              <label for="dp-newpass">${t('dashNewPass')}</label>
              ${pwHelper('dp-newpass', 'newPassword', isFa() ? 'رمز عبور جدید' : 'New Password', 'new-password', false, prevNewPass)}
              ${window.QB_PW_CHECKLIST_HTML ? window.QB_PW_CHECKLIST_HTML('dp-pwchecks', true) : `<div class="pw-hint">${t('dashPassHint')}</div>`}
            </div>
            <div class="dash-field">
              <label for="dp-confpass">${t('dashConfirmPass')}</label>
              ${pwHelper('dp-confpass', 'confirmPassword', isFa() ? 'تکرار رمز عبور جدید' : 'Confirm New Password', 'new-password', false, prevConfPass)}
            </div>
            <button type="submit" id="dp-save-btn" class="btn teal" style="width:100%;justify-content:center;margin-top:.35rem">${t('dashEditProfileBtn')}</button>
            <div id="dp-msg" style="margin-top:.55rem;font-size:.82rem;font-weight:700;text-align:center;min-height:1.2em"></div>
          </form>
        </div>

        <div style="display:flex;flex-direction:column;gap:1rem">
          <div class="dash-card">
            <h3>${ico('gift')} ${t('dashMyRefTitle')}</h3>
            <p class="stnote" style="margin:0 0 .5rem">${t('dashMyRefDesc')}</p>
            <div class="ref-code-box">
              <div>
                <div class="ref-code-val" id="my-ref-code-val">${esc(myRefCode)}</div>
                <div style="font-size:.76rem;color:var(--muted);margin-top:.2rem">${t('dashReferredCount')}: <b>${fa(refCnt)}</b></div>
              </div>
              <button type="button" class="btn sm teal" data-act="copy-ref" data-code="${esc(myRefCode)}">${ico('copy')} ${t('dashCopyRefBtn')}</button>
            </div>
          </div>

          <div class="dash-card">
            <h3>${ico('shield')} ${t('dashSecurityHeading')}</h3>
            <div class="dash-kv">
              <span>${isFa() ? 'شماره دانشجویی:' : 'University ID:'}</span>
              <b>${esc(u.universityId || localStorage.getItem('qb_uni_id') || '—')}</b>
            </div>
            <div class="dash-kv">
              <span>${isFa() ? 'درس فعال فعلی:' : 'Active Course:'}</span>
              <b>${esc(COURSE.title)}</b>
            </div>
            <div style="margin:.6rem 0">
              <div style="font-size:.8rem;color:var(--muted);margin-bottom:.35rem">${isFa() ? 'دروس مجاز حساب شما:' : 'Enrolled Courses on Account:'}</div>
              <div style="display:flex;gap:.35rem;flex-wrap:wrap">${coursesBadges}</div>
            </div>
            <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.7rem">
              <button type="button" class="btn rust sm" data-act="switchcourse">${t('switchCourse')}</button>
              <button type="button" class="btn red sm" data-act="logout">${t('logoutBtn')}</button>
            </div>

            <hr style="border:0;border-top:1px dashed var(--line);margin:1rem 0">
            <h4 style="margin:0 0 .35rem;font-size:.95rem;color:var(--tx);display:flex;align-items:center;gap:.4rem">${ico('monitor')} ${t('dashDeviceTitle')}</h4>
            <p class="stnote" style="margin:0 0 .55rem">${t('dashDeviceDesc')}</p>

            <div class="device-info-box" style="margin-bottom:.75rem">
              <div class="dev-row">
                <span style="color:var(--muted)">${t('dashCurrentDevice')}:</span>
                <span class="dev-name">${curDevLabel}</span>
              </div>
              <div class="dev-row">
                <span style="color:var(--muted)">${isFa() ? 'شناسه دستگاه:' : 'Device ID:'}</span>
                <span class="dev-id">${esc(curDevId)}</span>
              </div>
              ${curDevMeta ? `<div class="dev-row"><span style="color:var(--muted)">${isFa() ? 'آخرین فعالیت:' : 'Last Active:'}</span><span style="font-family:var(--mono);font-size:.75rem">${curDevMeta}</span></div>` : ''}
            </div>

            <div class="dash-kv" style="margin-bottom:.65rem">
              <span>${isFa() ? 'وضعیت ریست ۱۵ روزه:' : '15-Day Reset Status:'}</span>
              <b style="color:${dev.canReset ? 'var(--teal)' : 'var(--rust)'}">
                ${dev.canReset
                  ? (isFa() ? 'قابل استفاده (آماده ریست)' : 'Available Now')
                  : (isFa() ? `${fa(dev.daysRemaining)} روز باقی‌مانده تا ریست بعدی` : `${dev.daysRemaining} day(s) remaining`)}
              </b>
            </div>
            <button type="button" id="dp-reset-dev-btn" class="btn ${dev.canReset ? 'rust' : 'alt'}" style="width:100%;justify-content:center" ${dev.canReset ? '' : 'disabled'}>
              ${ico('redo')} ${t('dashResetDeviceBtn')}
            </button>
            <div id="dp-dev-msg" style="margin-top:.45rem;font-size:.8rem;font-weight:700;text-align:center;min-height:1.1em"></div>
          </div>

          <div class="dash-card">
            <h3>${ico('key')} ${t('dashRedeemTitle')}</h3>
            <p class="stnote" style="margin:0 0 .65rem">${t('dashRedeemDesc')}</p>
            <form id="dash-redeem-form" style="display:flex;gap:.5rem;flex-wrap:wrap">
              <input id="dp-lic-code" type="text" placeholder="${isFa() ? 'مثلاً MED-A1B2C3' : 'e.g. MED-A1B2C3'}" style="flex:1;min-width:160px;padding:.55rem .75rem;border:1.5px solid var(--bd);background:var(--cream);color:var(--tx);font-family:var(--mono);text-transform:uppercase" required>
              <button type="submit" id="dp-redeem-btn" class="btn teal">${t('dashRedeemBtn')}</button>
            </form>
            <div id="dp-redeem-msg" style="margin-top:.45rem;font-size:.8rem;font-weight:700;text-align:center;min-height:1.1em"></div>
          </div>
        </div>
      </div>
    `;
  }

  const sessRowsHtml = d.sessStats.map(x => {
    const accBadge = x.acc !== null
      ? `<span class="tag ${x.acc >= 70 ? 'ok' : (x.acc >= 45 ? 'gold' : 'bad')}">${fa(x.acc)}%</span>`
      : `<span class="tag">${isFa() ? 'شروع‌نشده' : 'Not started'}</span>`;
    return `<div style="padding:.65rem 0;border-bottom:1px solid var(--line)">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:.35rem">
        <a href="/s/${x.s.id}" style="font-weight:700;color:var(--tx);text-decoration:none">${esc(x.s.title)}</a>
        <div style="display:flex;align-items:center;gap:.5rem;font-size:.8rem">
          <span style="color:var(--muted)">${fa(x.ans)}/${fa(x.total)} (${isFa() ? 'درست:' : 'OK:'} ${fa(x.ok)} · ${isFa() ? 'غلط:' : 'Wrong:'} ${fa(x.wr)})</span>
          ${accBadge}
        </div>
      </div>
      <div class="bar"><i style="width:${x.comp}%"></i></div>
    </div>`;
  }).join('');

  const ovGaugeLbl = isFa() ? 'پیشرفت کل' : 'Overall Progress';

  app.innerHTML = `
    <section class="hero">
      <i class="sq1"></i><i class="sq2"></i><i class="dots"></i><i class="ring"></i>
      <div class="in">
        <span class="kick">${t('dashOverallEyebrow')}</span>
        <h1>${t('dashOverallTitle')}</h1>
        <p class="lead">${t('dashOverallSub')}</p>
        <div class="stats stats-dash-7" style="margin-top:1.1rem;margin-bottom:0">
          <div class="stat g-navy"><div class="v">${fa(ov.completion)}${isFa() ? '٪' : '%'}</div><div class="l">${t('dashCompletion')} (${fa(ov.answered)}/${fa(ov.totalQ)})</div></div>
          <div class="stat g-mustard"><div class="v">${ov.answered ? fa(ov.accuracy) + (isFa() ? '٪' : '%') : '—'}</div><div class="l">${t('accuracyStat')}</div></div>
          <div class="stat g-teal"><div class="v">${fa(ov.correct)}</div><div class="l">${t('correct')}</div></div>
          <div class="stat g-rust"><div class="v">${fa(ov.wrong)}</div><div class="l">${t('wrong')}</div></div>
          <div class="stat g-mustard"><div class="v">${fa(ov.saved)}</div><div class="l">${t('bookmarkedStat')} (${fa(ov.notes)} ${t('notesUnit')})</div></div>
          <div class="stat g-ink"><div class="v">${fa(ov.exams)}</div><div class="l">${t('dashExamsDone')}</div></div>
          ${renderArcGauge(ov.completion, ov.answered, ov.totalQ, ovGaugeLbl, 'g-teal')}
        </div>
      </div>
    </section>

    <div class="dash-grid" style="margin-top:1rem">
      <div class="dash-card">
        <h3>${ico('chart')} ${t('dashPerfHeading')} (${esc(COURSE.title)})</h3>
        <div class="dash-kv"><span>${t('questionsStat')} (${t('dashCompletion')}):</span><b>${fa(d.answered)} / ${fa(d.totalQ)} (${fa(d.completion)}${isFa() ? '٪' : '%'})</b></div>
        <div class="dash-kv"><span>${t('dashNetScore')}:</span><b style="color:var(--teal)">${netScoreTxt}</b></div>
        <div class="dash-kv"><span>${t('dashRepeatedMastery')}:</span><b>${repMasteryTxt}</b></div>
        <div class="dash-kv"><span>${t('dashAvgExamScore')}:</span><b>${d.avgExamScore !== null ? fa(d.avgExamScore) + (isFa() ? '٪' : '%') : '—'}</b></div>
        <div class="dash-kv"><span>${t('dashAvgPace')}:</span><b>${d.avgPaceSec !== null ? fa(d.avgPaceSec) + t('secUnit') : '—'}</b></div>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.85rem">
          ${!isGuest ? `<a class="btn teal sm" href="/builder">${ico('sliders')} ${t('navBuilder')}</a>` : ''}
          ${d.wrong ? `<a class="btn alt sm" href="/list/wrong">${t('kindWrong')} (${fa(d.wrong)})</a>` : ''}
          ${(!isGuest && d.savedCount) ? `<a class="btn alt sm" href="/saved">${t('navSaved')} (${fa(d.savedCount)})</a>` : ''}
        </div>
      </div>

      <div class="dash-card">
        <h3>${ico('list')} ${t('dashSessionBreakdown')} (${esc(COURSE.title)})</h3>
        <div style="max-height:270px;overflow-y:auto;padding-inline-end:.25rem">
          ${sessRowsHtml}
        </div>
      </div>
    </div>

    ${profileSectionHtml}
  ` + foot();

  bindDashboardForms();
}

function getAuthHeaders(withJson) {
  const h = {};
  if (withJson) h['Content-Type'] = 'application/json';
  const tok = localStorage.getItem('qb_auth_token') || localStorage.getItem('qb_session_token') || '';
  if (tok) h['Authorization'] = 'Bearer ' + tok;
  return h;
}

function bindDashboardForms() {
  if (window.QB_BIND_PW_CHECKLIST) {
    window.QB_BIND_PW_CHECKLIST('dp-newpass', 'dp-confpass', 'dp-pwchecks');
  }
  const profForm = $('#dash-profile-form');
  if (profForm) {
    profForm.addEventListener('submit', async e => {
      e.preventDefault();
      const msgEl = $('#dp-msg');
      const btn = $('#dp-save-btn');
      const fullName = ($('#dp-fullname').value || '').trim();
      const major = ($('#dp-major').value || '').trim();
      const term = ($('#dp-term').value || '').replace(/[^0-9]/g, '').trim();
      const referralCode = ($('#dp-ref').value || '').trim();
      const normPw = window.QB_NORM_PASSWORD || (v => String(v || ''));
      const currentPassword = $('#dp-curpass') ? normPw($('#dp-curpass').value) : '';
      const newPassword = $('#dp-newpass') ? normPw($('#dp-newpass').value) : '';
      const confirmPassword = $('#dp-confpass') ? normPw($('#dp-confpass').value) : '';

      if (!fullName || !major || !term) {
        msgEl.style.color = 'var(--rust)';
        msgEl.textContent = isFa() ? 'لطفاً نام، رشته و سمستر (عدد) را کامل وارد کنید.' : 'Please fill in Full Name, Major, and numeric Semester.';
        return;
      }
      if (newPassword) {
        if (window.QB_VALIDATE_PASSWORD) {
          const check = window.QB_VALIDATE_PASSWORD(newPassword);
          const pwErr = typeof check === 'string' ? check : (check && check.ok === false ? check.err : null);
          if (pwErr) {
            msgEl.style.color = 'var(--rust)';
            msgEl.textContent = window.QB_TRANSLATE_ERR ? window.QB_TRANSLATE_ERR(pwErr) : pwErr;
            return;
          }
        }
        if (newPassword !== confirmPassword) {
          msgEl.style.color = 'var(--rust)';
          msgEl.textContent = isFa() ? 'رمز عبور جدید و تکرار آن یکسان نیستند.' : 'New password and confirmation do not match.';
          return;
        }
      }

      btn.disabled = true;
      msgEl.style.color = 'var(--muted)';
      msgEl.textContent = isFa() ? 'در حال ذخیره...' : 'Saving changes...';
      try {
        const res = await fetch('/api/proxy?action=update_profile', {
          method: 'POST',
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            universityId: localStorage.getItem('qb_uni_id') || localStorage.getItem('qb_saved_user'),
            fullName, major, term, referralCode,
            currentPassword: currentPassword || undefined,
            newPassword: newPassword || undefined
          })
        });
        const data = await res.json();
        if (res.ok && (data.success || data.ok)) {
          const updatedUser = data.profile || {
            universityId: localStorage.getItem('qb_uni_id') || localStorage.getItem('qb_saved_user') || '',
            fullName: data.fullName || fullName,
            major: data.major || major,
            term: data.term || term,
            referralCode: data.referralCode !== undefined ? data.referralCode : referralCode,
            myReferralCode: data.myReferralCode || localStorage.getItem('qb_my_ref_code') || ''
          };
          dashProfileCache = Object.assign({}, dashProfileCache || {}, { user: updatedUser, fullName, major, term, referralCode });
          localStorage.setItem('qb_student_profile', JSON.stringify(updatedUser));
          localStorage.setItem('qb_saved_fullname', fullName);
          localStorage.setItem('qb_saved_major', major);
          localStorage.setItem('qb_saved_term', term);
          if ($('#dp-curpass')) $('#dp-curpass').value = '';
          if ($('#dp-newpass')) $('#dp-newpass').value = '';
          if ($('#dp-confpass')) $('#dp-confpass').value = '';
          msgEl.style.color = 'var(--teal)';
          msgEl.textContent = isFa() ? 'اطلاعات شما با موفقیت ذخیره شد.' : 'Profile updated successfully.';
        } else {
          msgEl.style.color = 'var(--rust)';
          msgEl.textContent = window.QB_TRANSLATE_ERR ? window.QB_TRANSLATE_ERR(data.error) : (data.error || 'Error');
        }
      } catch (err) {
        msgEl.style.color = 'var(--rust)';
        msgEl.textContent = isFa() ? 'خطا در ارتباط با سرور' : 'Server connection error';
      } finally {
        btn.disabled = false;
      }
    });
  }

  const resetDevBtn = $('#dp-reset-dev-btn');
  if (resetDevBtn) {
    resetDevBtn.addEventListener('click', async () => {
      const msgEl = $('#dp-dev-msg');
      const confirmMsg = isFa()
        ? 'آیا مطمئن هستید؟ پس از ریست قفل دستگاه، تا ۱۵ روز آینده امکان ریست مجدد نخواهید داشت.'
        : 'Reset your device lock now? You can only use this self-service reset once every 15 days.';
      if (!confirm(confirmMsg)) return;
      resetDevBtn.disabled = true;
      msgEl.style.color = 'var(--muted)';
      msgEl.textContent = isFa() ? 'در حال ریست قفل دستگاه...' : 'Resetting device lock...';
      try {
        const curDeviceId = window.QB_GET_DEVICE_ID ? window.QB_GET_DEVICE_ID() : undefined;
        const res = await fetch('/api/proxy?action=reset_device', {
          method: 'POST',
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            universityId: localStorage.getItem('qb_uni_id') || localStorage.getItem('qb_saved_user'),
            deviceId: curDeviceId,
            newDeviceId: curDeviceId
          })
        });
        const data = await res.json();
        if (res.ok && (data.success || data.ok)) {
          msgEl.style.color = 'var(--teal)';
          msgEl.textContent = isFa() ? 'قفل دستگاه شما با موفقیت ریست شد.' : 'Device lock reset successfully.';
          loadDashboardProfileFromServer();
        } else {
          msgEl.style.color = 'var(--rust)';
          msgEl.textContent = window.QB_TRANSLATE_ERR ? window.QB_TRANSLATE_ERR(data.error) : (data.error || 'Error');
          resetDevBtn.disabled = false;
        }
      } catch (err) {
        msgEl.style.color = 'var(--rust)';
        msgEl.textContent = isFa() ? 'خطا در ارتباط با سرور' : 'Server connection error';
        resetDevBtn.disabled = false;
      }
    });
  }

  const redeemForm = $('#dash-redeem-form');
  if (redeemForm) {
    redeemForm.addEventListener('submit', async e => {
      e.preventDefault();
      const codeInput = $('#dp-lic-code');
      const btn = $('#dp-redeem-btn');
      const msgEl = $('#dp-redeem-msg');
      const licenseKey = (codeInput.value || '').trim().toUpperCase();
      if (!licenseKey) return;
      btn.disabled = true;
      msgEl.style.color = 'var(--muted)';
      msgEl.textContent = isFa() ? 'در حال بررسی لایسنس...' : 'Verifying license...';
      try {
        const res = await fetch('/api/proxy?action=redeem_license', {
          method: 'POST',
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            universityId: localStorage.getItem('qb_uni_id') || localStorage.getItem('qb_saved_user'),
            licenseCode: licenseKey,
            licenseKey,
            deviceId: window.QB_GET_DEVICE_ID ? window.QB_GET_DEVICE_ID() : undefined
          })
        });
        const data = await res.json();
        if (res.ok && (data.success || data.ok)) {
          codeInput.value = '';
          if (Array.isArray(data.allowedCourses)) {
            localStorage.setItem('qb_allowed_courses', JSON.stringify(data.allowedCourses));
          }
          msgEl.style.color = 'var(--teal)';
          msgEl.textContent = isFa() ? 'لایسنس جدید با موفقیت به حساب شما اضافه شد.' : 'New license added to your account.';
          loadDashboardProfileFromServer();
        } else {
          msgEl.style.color = 'var(--rust)';
          msgEl.textContent = window.QB_TRANSLATE_ERR ? window.QB_TRANSLATE_ERR(data.error) : (data.error || 'Error');
        }
      } catch (err) {
        msgEl.style.color = 'var(--rust)';
        msgEl.textContent = isFa() ? 'خطا در ارتباط با سرور' : 'Server connection error';
      } finally {
        btn.disabled = false;
      }
    });
  }
}

async function loadDashboardProfileFromServer() {
  const isGuest = isGuestMode();
  const tok = localStorage.getItem('qb_auth_token') || localStorage.getItem('qb_session_token');
  if (isGuest || !tok) return;
  try {
    const res = await fetch('/api/proxy?action=profile', {
      method: 'GET',
      headers: getAuthHeaders(false),
      cache: 'no-store'
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data && (data.success || data.ok || data.username || data.user)) {
      const normalizedUser = data.user || {
        universityId: data.username || localStorage.getItem('qb_uni_id') || localStorage.getItem('qb_saved_user') || '',
        fullName: data.fullName || '',
        major: data.major || '',
        term: data.term || '',
        referralCode: data.referralCode || '',
        myReferralCode: data.myReferralCode || '',
        referredCount: data.referredCount || 0
      };
      dashProfileCache = Object.assign({}, data, { user: normalizedUser });
      localStorage.setItem('qb_student_profile', JSON.stringify(normalizedUser));
      if (normalizedUser.myReferralCode) localStorage.setItem('qb_my_ref_code', normalizedUser.myReferralCode);
      if (Array.isArray(data.allowedCourses)) {
        localStorage.setItem('qb_allowed_courses', JSON.stringify(data.allowedCourses));
      }
      if (getPath() === '/dashboard') renderDashboardContent();
    }
  } catch (e) {}
}

function dashboardPage() {
  renderDashboardContent();
  loadDashboardProfileFromServer();
}

/* ---------- settings ---------- */
function settingsPage() {
  const s = st.set;
  const curPdir = window.QB_GET_PAGE_DIR ? window.QB_GET_PAGE_DIR() : (document.documentElement.getAttribute('dir') || 'ltr');
  const curQdir = window.QB_GET_Q_DIR ? window.QB_GET_Q_DIR() : (document.documentElement.getAttribute('data-qdir') || 'ltr');
  app.innerHTML = `<h1 class="sechead" style="margin-top:0">${t('settingsHeading')}</h1>
  <div class="setrow"><h3>${t('courseAccount')}</h3>
  <div style="display:flex;gap:.6rem;flex-wrap:wrap"><button type="button" class="btn rust" data-act="switchcourse">${t('switchCourse')}</button><button type="button" class="btn red" data-act="logout">${t('logoutBtn')}</button></div></div>
  <div class="setrow"><h3>${t('appearance')}</h3><div class="seg">${[['auto', t('themeAuto')], ['light', t('themeLight')], ['dark', t('themeDark')]].map(([v, lbl]) => `<label><input type="radio" name="theme" value="${v}"${s.theme === v ? ' checked' : ''}> ${lbl}</label>`).join('')}</div></div>
  <div class="setrow"><h3>${t('pageDirHeading')}</h3><div class="seg">${[['rtl', t('dirRtl')], ['ltr', t('dirLtr')]].map(([v, lbl]) => `<label><input type="radio" name="pdir" value="${v}"${curPdir === v ? ' checked' : ''}> ${lbl}</label>`).join('')}</div></div>
  <div class="setrow"><h3>${t('qDirHeading')}</h3><div class="seg">${[['rtl', t('dirRtl')], ['ltr', t('dirLtr')]].map(([v, lbl]) => `<label><input type="radio" name="qdir" value="${v}"${curQdir === v ? ' checked' : ''}> ${lbl}</label>`).join('')}</div></div>
  <div class="setrow"><h3>${t('textSize')}: <span id="fsv">${fa(s.fs)}%</span></h3><div style="display:inline-flex;align-items:center;border:2px solid var(--bd);background:var(--paper);box-shadow:2px 2px 0 var(--sh)"><button type="button" data-act="fs-step" data-delta="-5" style="width:2.2rem;height:2.1rem;border:0;border-inline-end:1.5px solid var(--bd);background:var(--card);color:var(--tx);font-weight:900;font-size:1.1rem;cursor:pointer">−</button><button type="button" data-act="fs-step" data-delta="0" id="fsv-btn" style="min-width:3.8rem;height:2.1rem;padding:0 .55rem;border:0;background:var(--paper);color:var(--tx);font-family:var(--mono);font-weight:800;font-size:.86rem;cursor:pointer">${fa(s.fs)}%</button><button type="button" data-act="fs-step" data-delta="5" style="width:2.2rem;height:2.1rem;border:0;border-inline-start:1.5px solid var(--bd);background:var(--card);color:var(--tx);font-weight:900;font-size:1.1rem;cursor:pointer">+</button></div></div>
  <div class="setrow"><h3>${t('lessonsHeading')}</h3><div class="seg"><label><input type="checkbox" id="openless"${s.open ? ' checked' : ''}> ${t('openLessonsAuto')}</label></div></div>
  <div class="setrow"><h3>${t('backupHeading')}</h3><p class="stnote">${t('backupNote')}</p>
  <div style="display:flex;gap:.6rem;flex-wrap:wrap"><button class="btn teal" data-act="export">${t('downloadBackup')}</button><label class="btn alt" style="cursor:pointer">${t('importFile')}<input type="file" id="imp" accept="application/json,.json" class="sr"></label></div></div>
  <div class="setrow"><h3>${t('resetHeading')}</h3><p class="stnote">${t('resetProgNote')}</p><div style="display:flex;gap:.6rem;flex-wrap:wrap"><button class="btn alt" data-act="resetprog">${ico('redo')} ${t('resetProgBtn')}</button><button class="btn alt" data-act="resetmarks">${t('resetMarksBtn')}</button></div></div>` + foot();
}
function toast(m) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = m; document.body.appendChild(el); setTimeout(() => el.remove(), 2200); }
function doExport() {
  const blob = new Blob([JSON.stringify({ app: 'qbank', course: COURSE.slug, v: 1, a: st.a, m: st.m, att: st.att }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = COURSE.slug + '-qb-progress-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function doImport(file) {
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const j = JSON.parse(rd.result); if (j.app !== 'qbank' && j.app !== 'cardioqbdemo') throw 0;
      Object.keys(j.a || {}).forEach(k => { if (byId[k] && (!st.a[k] || (j.a[k].t || 0) > (st.a[k].t || 0))) st.a[k] = j.a[k]; });
      Object.keys(j.m || {}).forEach(k => { if (byId[k]) st.m[k] = Object.assign({}, j.m[k], st.m[k] || {}); });
      const have = new Set(st.att.map(a => a.id)); (j.att || []).forEach(a => { if (!have.has(a.id)) st.att.push(a); });
      st.att.sort((a, b) => a.id - b.id); save(); badges(); toast(t('toastImported'));
    } catch (e) { toast(t('toastInvalid')); }
  };
  rd.readAsText(file);
}

/* ---------- nav ---------- */
function getNavItems() {
  return [
    ['/', t('navHome'), 'home', /^\/?$/],
    ['/sessions', t('navSessions'), 'list', /^\/(sessions|s\/)/],
    ['/exams', t('navExams'), 'exam', /^\/(exams|e\/|run|r\/)/],
    ['/builder', t('navBuilder'), 'sliders', /^\/builder/],
    ['/saved', t('navSaved'), 'star', /^\/(saved|list\/marked)/],
    ['/traps', t('navTraps'), 'bolt', /^\/traps/],
    ['/dashboard', t('navDashboard'), 'user', /^\/dashboard/]
  ];
}
function badges() { const b = $('.bnav [data-cnt]'); if (b) { const n = isGuestMode() ? 0 : markedCount(); b.textContent = fa(n); b.style.display = n ? '' : 'none'; } }
function renderNav(path) {
  const nav = getNavItems();
  $('#bnav').innerHTML = nav.map(n => `<a href="${n[0]}" class="${n[3].test(path) ? 'on' : ''}">${ico(n[2], n[2] === 'star' && n[3].test(path))}<span>${n[1]}</span>${n[2] === 'star' ? `<span class="cnt" data-cnt>${fa(isGuestMode() ? 0 : markedCount())}</span>` : ''}</a>`).join('');
  $('#dnav').innerHTML = nav.map(n => `<a href="${n[0]}" class="${n[3].test(path) ? 'on' : ''}">${n[1]}</a>`).join('');
  badges();
  if (window.QB_SYNC_SEARCH) window.QB_SYNC_SEARCH();
}

/* ---------- router ---------- */
const app = $('#app');
const ROUTES = [
  [/^\/?$/, home],
  [/^\/sessions$/, sessionsPage],
  [/^\/s\/([\w-]+)$/, m => viewList('session-' + m[1])],
  [/^\/exams$/, examsPage],
  [/^\/builder$/, builderPage],
  [/^\/(?:saved|print-sheet)$/, () => viewList('marked')],
  [/^\/e\/([\w-]+)$/, m => viewLanding(m[1])],
  [/^\/run\/([\w-]+)$/, m => viewRun(m[1])],
  [/^\/r\/(\d+)$/, m => viewResult(m[1])],
  [/^\/list\/([\w-]+)$/, m => viewList(m[1])],
  [/^\/q\/([\w-]+)$/, m => viewSingle(m[1])],
  [/^\/traps$/, trapsPage],
  [/^\/dashboard$/, dashboardPage],
  [/^\/search\/?(.*)$/, m => viewSearch(decodeURIComponent(m[1]))],
  [/^\/settings$/, settingsPage]
];
let lastPath = null;
function route(preserveScroll) {
  clearInterval(timerI);
  let path = getPath();
  if (path === '/print-sheet' || path === '/list/marked') {
    path = '/saved';
    history.replaceState(null, '', '/saved');
  }
  renderNav(path);
  let done = false;
  for (const [re, fn] of ROUTES) { const m = path.match(re); if (m) { fn(m); done = true; break; } }
  if (!done) notFound();
  if (hasUserProgress() && (/^\/(s|list|e|q)\//.test(path) || path === '/saved')) { st.last = path; save(); }
  if (!preserveScroll && (path !== lastPath || !/^\/search/.test(path))) window.scrollTo(0, 0);
  lastPath = path;
  document.title = COURSE.title + ' · Medical QnQ';
}
window.addEventListener('popstate', () => route(false));
window.QB_ON_LANG_CHANGE = function () {
  const y = window.scrollY;
  route(true);
  window.scrollTo(0, y);
};

/* ---------- core question actions (shared by click & keyboard shortcuts) ---------- */
function setActiveQ(id) {
  if (!id || activeQId === id) return;
  activeQId = id;
  $$('.q.kb-focus').forEach(el => { if (el.dataset.id !== id) el.classList.remove('kb-focus'); });
  const cur = document.getElementById('q-' + id);
  if (cur) cur.classList.add('kb-focus');
}
function getActiveCard() {
  if (activeQId) {
    const el = document.getElementById('q-' + activeQId);
    if (el) return el;
  }
  const cards = $$('.q[data-id]');
  if (!cards.length) return null;
  for (const c of cards) {
    const rc = c.getBoundingClientRect();
    if (rc.bottom > 90) {
      setActiveQ(c.dataset.id);
      return c;
    }
  }
  setActiveQ(cards[0].dataset.id);
  return cards[0];
}
function toggleStrikeOpt(id, i) {
  const q = byId[id]; if (!q) return;
  const card = document.getElementById('q-' + id);
  if (card) {
    const mode = card.dataset.mode;
    if (mode === 'review') return;
    if (mode === 'list' && (st.a[id] || peek.has(id))) return;
  }
  st.sk = st.sk || {};
  const arr = (st.sk[id] || []).slice();
  const idx = arr.indexOf(i);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(i);
  if (arr.length) st.sk[id] = arr;
  else delete st.sk[id];
  save();
  rerender(id);
}
function triggerPick(id, i, card) {
  const q = byId[id]; if (!q || i < 0 || i >= q.opts.length) return;
  card = card || document.getElementById('q-' + id);
  if (!card) return;
  setActiveQ(id);
  const mode = card.dataset.mode;
  if (st.sk && st.sk[id]) {
    st.sk[id] = st.sk[id].filter(x => x !== i);
    if (!st.sk[id].length) delete st.sk[id];
  }
  if (mode === 'list') {
    if (st.a[id]) return;
    const ok = i === q.answer; st.a[id] = { c: i, ok, t: Date.now(), wr: ok ? 0 : 1 };
    const p = getPath(); if (p && p !== '/') st.last = p;
    peek.delete(id); save(); rerender(id); refreshHeader();
  } else if (mode === 'run' && st.draft) {
    recordRunPacing();
    if (st.draft.ans[id] === i) delete st.draft.ans[id]; else st.draft.ans[id] = i;
    save(); rerender(id); updateRun();
  }
}
function triggerMark(id) {
  if (isGuestMode()) {
    toast(t('guestLockToast'));
    return;
  }
  if (!byId[id]) return;
  setActiveQ(id);
  if (st.m[id]) delete st.m[id];
  else { st.m[id] = { t: Date.now(), n: '' }; const p = getPath(); if (p && p !== '/') st.last = p; }
  if (!hasUserProgress()) st.last = null;
  save(); rerender(id); badges(); refreshHeader(); if (st.draft) updateRun();
  if (isSavedRoute() && !st.m[id]) toast(t('toastRemovedMark'));
}

/* ---------- events ---------- */
// Right-click on option -> toggle option strikethrough
document.addEventListener('contextmenu', e => {
  const opt = e.target.closest('.opt[data-q][data-i]');
  if (opt) {
    e.preventDefault();
    const id = opt.dataset.q, i = +opt.dataset.i;
    setActiveQ(id);
    toggleStrikeOpt(id, i);
  }
});

// Track hovered/clicked question card for keyboard shortcuts
document.addEventListener('pointerover', e => {
  const qEl = e.target.closest('.q[data-id]');
  if (qEl && qEl.dataset.id !== activeQId) setActiveQ(qEl.dataset.id);
});

// Keyboard shortcuts (1-4 options, Left/Right next/prev question, B bookmark, Space show/hide answer)
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const tg = e.target;
  if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
  if ($('#qb-switch-modal')) return;

  const cards = $$('.q[data-id]');
  if (!cards.length) return;

  // 1 to 4 (including Numpad & Persian digits)
  const keyMap = { '1': 0, '2': 1, '3': 2, '4': 3, '۱': 0, '۲': 1, '۳': 2, '۴': 3 };
  let optIdx = keyMap[e.key];
  if (optIdx === undefined && /^Digit[1-4]$/.test(e.code)) optIdx = +e.code.slice(5) - 1;
  if (optIdx === undefined && /^Numpad[1-4]$/.test(e.code)) optIdx = +e.code.slice(6) - 1;
  if (optIdx !== undefined) {
    const card = getActiveCard();
    if (card) {
      e.preventDefault();
      triggerPick(card.dataset.id, optIdx, card);
    }
    return;
  }

  // B / ذ -> Bookmark active question
  if (e.code === 'KeyB' || e.key === 'b' || e.key === 'B' || e.key === 'ذ') {
    const card = getActiveCard();
    if (card) {
      e.preventDefault();
      triggerMark(card.dataset.id);
    }
    return;
  }

  // Space -> Show / Hide answer in list mode
  if (e.code === 'Space' || e.key === ' ') {
    const card = getActiveCard();
    if (card && card.dataset.mode === 'list') {
      e.preventDefault();
      const id = card.dataset.id;
      const revealed = !!st.a[id] || peek.has(id);
      if (!revealed) {
        peek.add(id);
        rerender(id);
      } else {
        delete st.a[id];
        delete st.sk[id];
        peek.delete(id);
        if (!hasUserProgress()) st.last = null;
        save();
        rerender(id);
        refreshHeader();
      }
    }
    return;
  }

  // ArrowRight / ArrowLeft -> Navigate between questions
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const isRtl = (document.documentElement.getAttribute('dir') || 'ltr') === 'rtl';
    const isNext = isRtl ? (e.key === 'ArrowLeft') : (e.key === 'ArrowRight');

    // On single question view (/q/:id), follow Next/Prev question links
    if (/^\/q\//.test(getPath())) {
      const link = $(isNext ? '#single-next' : '#single-prev');
      if (link) {
        e.preventDefault();
        navTo(link.getAttribute('href'));
      }
      return;
    }

    // On multi-question list / exam / review pages, move focus to next/prev question card
    const cur = getActiveCard();
    const idx = cur ? cards.indexOf(cur) : 0;
    const nextIdx = isNext ? Math.min(cards.length - 1, idx + 1) : Math.max(0, idx - 1);
    const target = cards[nextIdx];
    if (target) {
      e.preventDefault();
      setActiveQ(target.dataset.id);
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
});

document.addEventListener('click', e => {
  // رهگیری تمام لینک‌های داخلی برای باز شدن بدون # و بدون رفرش صفحه
  const link = e.target.closest('a[href]');
  if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey && !link.target && !link.hasAttribute('download')) {
    const href = link.getAttribute('href') || '';
    if (href.startsWith('/') || href.startsWith('#/')) {
      e.preventDefault();
      navTo(href);
      return;
    }
  }

  const jump = e.target.closest('[data-jump]');
  if (jump) {
    let el = document.getElementById('q-' + jump.dataset.jump);
    const rm = getPath().match(/^\/r\/(\d+)/);
    if (!el && rm) { LS['r' + rm[1]].all = true; const y = window.scrollY; viewResult(rm[1]); window.scrollTo(0, y); el = document.getElementById('q-' + jump.dataset.jump); }
    if (el) {
      setActiveQ(jump.dataset.jump);
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return;
  }
  const btn = e.target.closest('[data-act]'); if (!btn) return;
  const act = btn.dataset.act, id = btn.dataset.q;
  switch (act) {
    case 'switchcourse': if (window.QB_OPEN_SWITCH_COURSE) window.QB_OPEN_SWITCH_COURSE(); break;
    case 'guest-auth': if (window.QB_LOGOUT) window.QB_LOGOUT(); break;
    case 'logout': if (isGuestMode() || confirm(t('confirmLogout'))) window.QB_LOGOUT(); break;
    case 'copy-ref': {
      const code = btn.dataset.code || '';
      if (code && navigator.clipboard) {
        navigator.clipboard.writeText(code).then(() => toast(t('dashRefCopied'))).catch(() => {});
      } else if (code) {
        toast(t('dashRefCopied'));
      }
      break;
    }
    case 'strike': {
      e.stopPropagation();
      setActiveQ(id);
      toggleStrikeOpt(id, +btn.dataset.i);
      break;
    }
    case 'pick': {
      triggerPick(id, +btn.dataset.i, btn.closest('.q'));
      break;
    }
    case 'peek': setActiveQ(id); peek.add(id); rerender(id); break;
    case 'reset': setActiveQ(id); delete st.a[id]; delete st.sk[id]; peek.delete(id); if (!hasUserProgress()) st.last = null; save(); rerender(id); refreshHeader(); break;
    case 'mark': triggerMark(id); break;
    case 'resetlist': {
      const r = resolve(btn.dataset.key);
      if (r && confirm(t('confirmResetList'))) {
        r.ids.forEach(qid => { delete st.a[qid]; delete st.sk[qid]; peek.delete(qid); });
        if (!hasUserProgress()) st.last = null;
        save(); route(true); toast(t('toastCleared'));
      }
      break;
    }
    case 'bldr-sall': S.forEach(s => bldr.sess.add(s.id)); builderPage(); break;
    case 'bldr-snone': bldr.sess.clear(); builderPage(); break;
    case 'bldr-type': bldr.type = btn.dataset.k; builderPage(); break;
    case 'bldr-cnt': bldr.count = +btn.dataset.n; builderPage(); break;
    case 'bldr-launch': launchCustomQuiz(btn.dataset.mode); break;
    case 'filter': LS[btn.dataset.key].f = btn.dataset.k; LS[btn.dataset.key].shown = 30; route(); break;
    case 'sort': { const l = LS[btn.dataset.key]; l.sort = l.sort === 'rep' ? 'orig' : 'rep'; route(); break; }
    case 'more': { const y = window.scrollY; LS[btn.dataset.key].shown += 30; viewList(btn.dataset.key); window.scrollTo(0, y); break; }
    case 'finish': finishExam(false); break;
    case 'rall': LS['r' + btn.dataset.id].all = btn.dataset.v === '1'; viewResult(btn.dataset.id); break;
    case 'markwrong': {
      if (isGuestMode()) { toast(t('guestLockToast')); break; }
      const at = st.att.find(a => String(a.id) === btn.dataset.att); let n = 0;
      at.order.forEach(q => { if (byId[q] && at.ans[q] !== byId[q].answer && !st.m[q]) { st.m[q] = { t: Date.now(), n: '' }; n++; } });
      save(); badges(); toast(isFa() ? `${fa(n)} سؤال نشان شد` : `${fa(n)} saved`); break;
    }
    case 'tf': trapF = btn.dataset.k; trapShown = 30; trapsPage(); break;
    case 'tmore': trapShown += 30; trapsPage(); break;
    case 'fs-step': {
      const d = +btn.dataset.delta || 0;
      st.set.fs = d === 0 ? 100 : Math.max(85, Math.min(140, (st.set.fs || 100) + d));
      if ($('#fsv')) $('#fsv').textContent = fa(st.set.fs) + '%';
      if ($('#fsv-btn')) $('#fsv-btn').textContent = fa(st.set.fs) + '%';
      applySettings();
      save();
      break;
    }
    case 'export': doExport(); break;
    case 'resetprog': if (confirm(t('confirmClearProg'))) { st.a = {}; st.sk = {}; st.att = []; st.draft = null; if (!hasUserProgress()) st.last = null; save(); toast(t('toastCleared')); } break;
    case 'resetmarks': if (confirm(t('confirmClearMarks'))) { st.m = {}; if (!hasUserProgress()) st.last = null; save(); badges(); toast(t('toastCleared')); } break;
  }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'startform') { e.preventDefault(); const key = e.submitter ? e.submitter.dataset.key : null; startExam(key || (getPath().match(/\/e\/([\w-]+)/) || [])[1], e.target.rand.checked); }
});
document.addEventListener('change', e => {
  const tg = e.target;
  if (tg.name === 'theme') { st.set.theme = tg.value; applySettings(); save(); }
  else if (tg.name === 'pdir' && window.QB_SET_PAGE_DIR) { window.QB_SET_PAGE_DIR(tg.value); }
  else if (tg.name === 'qdir' && window.QB_SET_Q_DIR) { window.QB_SET_Q_DIR(tg.value); }
  else if (tg.id === 'openless') { st.set.open = tg.checked; save(); }
  else if (tg.id === 'imp' && tg.files[0]) doImport(tg.files[0]);
  else if (tg.dataset && tg.dataset.bldrSess) {
    const sid = tg.dataset.bldrSess;
    if (tg.checked) bldr.sess.add(sid); else bldr.sess.delete(sid);
    builderPage();
  }
  else if (tg.name === 'bldr-time') { bldr.timeMode = tg.value; builderPage(); }
  else if (tg.id === 'bldr-shuffle') { bldr.shuffle = tg.checked; }
  else if (tg.id === 'bldr-cnt-num' || tg.id === 'bldr-cnt-range') { builderPage(); }
  else if (tg.id === 'bldr-custom-min') { builderPage(); }
  else if (tg.dataset && tg.dataset.savedInc) {
    savedCfg[tg.dataset.savedInc] = tg.checked;
    const y = window.scrollY;
    viewList('marked');
    window.scrollTo(0, y);
  }
});
function updateBldrSummaryInPlace() {
  const maxN = getBldrPool().length;
  const chosenN = maxN ? Math.min(bldr.count, maxN) : 0;
  const effMin = bldr.timeMode === 'auto' ? chosenN : (bldr.timeMode === 'custom' ? Math.max(1, +bldr.customMin || chosenN) : 0);
  const big = $('.bldr-summary .cnt-big');
  if (big) {
    big.textContent = isFa()
      ? `${fa(chosenN)} سؤال از ${fa(bldr.sess.size)} جلسه` + (effMin > 0 ? ` · زمان: ${fa(effMin)} دقیقه` : ' · بدون محدودیت زمان')
      : `${fa(chosenN)} questions from ${fa(bldr.sess.size)} session(s)` + (effMin > 0 ? ` · Time: ${fa(effMin)} min` : ' · Unlimited time');
  }
}
document.addEventListener('input', e => {
  const tg = e.target;
  if (tg.dataset && tg.dataset.note) {
    if (isGuestMode()) { tg.value = ''; toast(t('guestLockToast')); return; }
    const id = tg.dataset.note;
    if (st.m[id]) { st.m[id].n = tg.value; save(); refreshHeader(); }
  }
  else if (tg.id === 'fs') { st.set.fs = +tg.value; $('#fsv').textContent = fa(tg.value) + '%'; applySettings(); save(); }
  else if (tg.id === 'bldr-cnt-num' || tg.id === 'bldr-cnt-range') {
    const maxN = getBldrPool().length;
    const v = Math.max(1, Math.min(maxN || 1, +tg.value || 1));
    bldr.count = v;
    const numEl = $('#bldr-cnt-num'), rngEl = $('#bldr-cnt-range');
    if (numEl && numEl !== tg) numEl.value = v;
    if (rngEl && rngEl !== tg) rngEl.value = v;
    updateBldrSummaryInPlace();
  }
  else if (tg.id === 'bldr-custom-min') {
    bldr.customMin = Math.max(1, Math.min(300, +tg.value || 1));
    bldr.timeMode = 'custom';
    const rad = $('input[name="bldr-time"][value="custom"]');
    if (rad) rad.checked = true;
    updateBldrSummaryInPlace();
  }
});
let sT;
$('#sform').addEventListener('submit', e => { e.preventDefault(); const v = $('#sq').value.trim(); navTo('/search/' + encodeURIComponent(v)); $('#sq').blur(); });
$('#sq').addEventListener('input', e => {
  clearTimeout(sT);
  sT = setTimeout(() => {
    const v = e.target.value.trim(), inSearch = /^\/search/.test(getPath());
    if (inSearch) { history.replaceState(null, '', '/search/' + encodeURIComponent(v)); viewSearch(v); }
    else if (v) navTo('/search/' + encodeURIComponent(v));
  }, 220);
});

route();
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();