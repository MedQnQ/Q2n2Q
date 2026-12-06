import { NextRequest, NextResponse } from 'next/server';
import { getAdminPath } from './server-mode';

interface PreviewCourseRecord {
  slug: string;
  title: string;
  qdata: {
    title: string;
    sessions: {
      id: string;
      eyebrow: string;
      title: string;
      color: 'teal' | 'mustard' | 'rust' | 'navy' | 'ink';
    }[];
    questions: {
      id: string;
      num: number;
      session: string;
      text: string;
      opts: string[];
      answer: number;
      explain: string;
      lesson?: string;
      traps?: string[];
      exams?: string[];
      full?: boolean;
    }[];
  };
}

const PREVIEW_COURSES: Record<string, PreviewCourseRecord> = {
  'pulmonology-tehran-fa': {
    slug: 'pulmonology-tehran-fa',
    title: 'ریه · علوم پزشکی تهران · فارسی',
    qdata: {
      title: 'کورس دستگاه تنفس (ریه) · دانشگاه علوم پزشکی تهران',
      sessions: [
        { id: 's1', eyebrow: 'جلسه ۱', title: 'تشخیص آزمایشگاهی بیماری‌های ریه', color: 'teal' },
        { id: 's2', eyebrow: 'جلسه ۲', title: 'اختلالات اسید و باز و گازهای خونی', color: 'mustard' },
        { id: 's3', eyebrow: 'جلسه ۳', title: 'آناتومی و نشانه‌شناسی بالینی تنفس', color: 'navy' },
        { id: 's4', eyebrow: 'جلسه ۴', title: 'فیزیولوژی تنفس: پرفیوژن و ونتیلاسیون', color: 'rust' },
        { id: 's5', eyebrow: 'جلسه ۵', title: 'انکولوژی ریه و ندول‌های ریوی', color: 'teal' },
        { id: 's6', eyebrow: 'جلسه ۶', title: 'مکانیسم‌های دفاعی و ایمونولوژی ریه', color: 'mustard' }
      ],
      questions: [
        {
          id: 'pulm-q1',
          num: 1,
          session: 's1',
          text: 'در بیمار مبتلا به افیوژن پلور اگزوداتیو ناشی از سل، کدام یافته در مایع پلور بیشترین ارزش تشخیصی را دارد؟',
          opts: [
            'سطح ADA بالای ۴۰ واحد بر لیتر همراه با غلبه لنفوسیتی',
            'نسبت پروتئین مایع پلور به سرم کمتر از ۰/۳',
            'کاهش شدید گلوکز مایع پلور به کمتر از ۲۰ همراه با ائوزینوفیلی',
            'وجود کریستال‌های کلسترول فراوان در اسمیر مستقیم'
          ],
          answer: 0,
          explain: 'در پلورزی سلی، مایع پلور اگزوداتیو با غلبه لنفوسیتی بوده و سطح آدنوزین دآمیناز (ADA) بالای ۴۰ U/L حساسیت و ویژگی بسیار بالایی دارد.',
          lesson: 'معیارهای لایت (Light Criteria): نسبت پروتئین پلور به سرم > 0.5 یا نسبت LDH پلور به سرم > 0.6 یا LDH پلور بیش از دو سوم حد بالای نرمال سرم.',
          traps: ['در ۴۸ ساعت اول پلورزی سلی ممکن است نوتروفیل‌ها غالب باشند، اما به‌سرعت جای خود را به لنفوسیت‌ها می‌دهند.'],
          exams: ['ورودی اسفند ۱۴۰۱', 'میانترم مهر ۱۴۰۲', 'پایان‌ترم بهمن ۱۴۰۲']
        },
        {
          id: 'pulm-q2',
          num: 2,
          session: 's1',
          text: 'کدام یک از موارد زیر در اسپیرومتری بیمار مبتلا به COPD تیپیک مشاهده می‌شود؟',
          opts: [
            'کاهش نسبت FEV1/FVC به کمتر از ۰/۷ پس از تجویز برونکودیلاتور',
            'افزایش FEV1 به میزان بیش از ۲۰٪ و ۴۰۰ میلی‌لیتر پس از سالبوتامول',
            'کاهش همزمان TLC و RV همراه با نسبت FEV1/FVC طبیعی',
            'افزایش ظرفیت انتشار مونوکسید کربن (DLCO) در نوع آمفیزماتو'
          ],
          answer: 0,
          explain: 'معیار قطعی انسداد پایدار راه هوایی در COPD، نسبت FEV1/FVC کمتر از ۰/۷۰ پس از برونکودیلاتور است.',
          lesson: 'در آمفیزم به علت تخریب دیواره آلوئولی، سطح تبادل گازی کاهش یافته و DLCO افت می‌کند؛ در حالی که در آسم DLCO طبیعی یا حتی افزایش‌یافته است.',
          traps: ['کاهش DLCO شاخص افتراق آمفیزم از برونشیت مزمن و آسم است.'],
          exams: ['ورودی اسفند ۱۴۰۱', 'پایان‌ترم بهمن ۱۴۰۲', 'جامع علوم پایه ۱۴۰۳']
        },
        {
          id: 'pulm-q3',
          num: 3,
          session: 's2',
          text: 'بیماری با pH = 7.28، PaCO2 = 60 mmHg و HCO3 = 27 mEq/L مراجعه کرده است. اختلال اسید و باز وی کدام است؟',
          opts: [
            'اسیدوز تنفسی حاد',
            'اسیدوز تنفسی مزمن با جبران کامل کلیوی',
            'اسیدوز متابولیک با آنیون گپ بالا',
            'آلکالوز متابولیک همراه با آلکالوز تنفسی'
          ],
          answer: 0,
          explain: 'به ازای هر ۱۰ میلی‌متر جیوه افزایش حاد PaCO2 از ۴۰، بیکربنات ۱ واحد افزایش می‌یابد (از ۲۴ به ۲۶-۲۷). بنابراین اسیدوز تنفسی حاد است.',
          lesson: 'در اسیدوز تنفسی حاد: ΔHCO3 = 0.1 × ΔPaCO2. در اسیدوز تنفسی مزمن: ΔHCO3 = 0.35 × ΔPaCO2.',
          traps: ['فراموش نکنید در فرم مزمن اسیدوز تنفسی، بیکربنات به ازای ۲۰ واحد افزایش PaCO2 حدود ۷ واحد بالا می‌رود (حدود ۳۱).'],
          exams: ['میانترم مهر ۱۴۰۲', 'پایان‌ترم بهمن ۱۴۰۲', 'جامع علوم پایه ۱۴۰۳']
        },
        {
          id: 'pulm-q4',
          num: 4,
          session: 's2',
          text: 'کدام وضعیت باعث اسیدوز متابولیک با آنیون گپ طبیعی (هایپرکلرمیک) می‌شود؟',
          opts: [
            'اسهال شدید و اسیدوز توبولار کلیوی (RTA)',
            'کتواسیدوز دیابتی (DKA)',
            'مسمومیت با متانول و اتیلن گلیکول',
            'اسیدوز لاکتیک ناشی از شوک سپتیک'
          ],
          answer: 0,
          explain: 'دفع بیکربنات از طریق گوارش (اسهال) یا کلیه (RTA) منجر به اسیدوز متابولیک با آنیون گپ نرمال (هایپرکلرمیک) می‌گردد.',
          lesson: 'فرمول آنیون گپ: AG = Na - (Cl + HCO3). مقدار نرمال آن بین ۸ تا ۱۲ mEq/L است.',
          traps: ['استفراغ شدید باعث آلکالوز متابولیک هیپوکلرمیک می‌شود، اما اسهال شدید اسیدوز متابولیک با آنیون گپ نرمال ایجاد می‌کند.'],
          exams: ['ورودی اسفند ۱۴۰۱', 'میانترم مهر ۱۴۰۲']
        },
        {
          id: 'pulm-q5',
          num: 5,
          session: 's3',
          text: 'در معاینه بالینی قفسه سینه، کاهش فرمیitus لمسی (Tactile Fremitus) همراه با دق مات (Dullness) و انحراف تراشه به سمت مقابل نشانه چیست؟',
          opts: [
            'افیوژن پلور وسیع',
            'کانسولیداسیون لوبار ریه (پنومونی لوبار)',
            'پنوموتوراکس فشارنده',
            'آتلکتازی انسدادی کامل یک لوب'
          ],
          answer: 0,
          explain: 'مایع در فضای پلور مانع انتقال ارتعاش صوتی شده (کاهش فرمیitus)، دق کاملاً مات می‌دهد و در حجم زیاد مدیاستن را به سمت مقابل شیفت می‌دهد.',
          lesson: 'در پنومونی لوبار فرمیitus لمسی افزایش می‌یابد؛ در پنوموتوراکس دق هایپررزونان است؛ در آتلکتازی تراشه به سمت ضایعه کشیده می‌شود.',
          traps: ['اشتباه گرفتن آتلکتازی و افیوژن پلور: هر دو دق مات و کاهش صدا دارند، اما آتلکتازی تراشه را به سمت خود می‌کشد!'],
          exams: ['ورودی اسفند ۱۴۰۱', 'میانترم مهر ۱۴۰۲', 'پایان‌ترم بهمن ۱۴۰۲']
        },
        {
          id: 'pulm-q6',
          num: 6,
          session: 's3',
          text: 'سندرم هورنر (پتوز، میوز، آنهیدروز) در تومور پانکوست (قله ریه) ناشی از درگیری کدام ساختار آناتومیک است؟',
          opts: [
            'زنجیره سمپاتیک گردنی و گانگلیون ستاره‌ای',
            'عصب فرنیک در مدیاستن فوقانی',
            'عصب راجعه حنجره (Recurrent Laryngeal)',
            'تنه تحتانی شبکه بازویی (C8-T1)'
          ],
          answer: 0,
          explain: 'تهاجم تومور شیار فوقانی ریه (Pancoast) به گانگلیون ستاره‌ای سمپاتیک باعث سندرم هورنر هم‌سمت می‌شود.',
          lesson: 'درگیری شبکه بازویی (C8-T1) درد شانه و آتروفی عضلات دست می‌دهد و درگیری عصب راجعه حنجره خشونت صدا ایجاد می‌کند.',
          exams: ['پایان‌ترم بهمن ۱۴۰۲']
        },
        {
          id: 'pulm-q7',
          num: 7,
          session: 's4',
          text: 'در وضعیت ایستاده، نسبت تهویه به خونرسانی (V/Q ratio) در کدام بخش ریه در بالاترین حد خود قرار دارد؟',
          opts: [
            'قله ریه (Apex)',
            'قاعده ریه (Base)',
            'ناحیه میانی ریه در سطح دهلیز چپ',
            'در تمام نقاط ریه یکسان و برابر ۰/۸ است'
          ],
          answer: 0,
          explain: 'در قله ریه هرچند هم تهویه و هم خونرسانی کمتر از قاعده است، اما افت خونرسانی بسیار شدیدتر از تهویه است؛ بنابراین نسبت V/Q در قله به حدود ۳ می‌رسد.',
          lesson: 'به همین دلیل باکتری مایکوباکتریوم توبرکلوزیس (هوازی اجباری) تمایل به کلونیزاسیون ثانویه در قله ریه دارد.',
          traps: ['مقدار مطلق تهویه (V) و خونرسانی (Q) در قاعده ریه بیشتر است، اما نسبت V/Q در قله ریه بالاتر است!'],
          exams: ['ورودی اسفند ۱۴۰۱', 'میانترم مهر ۱۴۰۲', 'جامع علوم پایه ۱۴۰۳']
        },
        {
          id: 'pulm-q8',
          num: 8,
          session: 's4',
          text: 'در کدام یک از علل هیپوکسمی زیر، تجویز اکسیژن ۱۰۰٪ کمترین تأثیر را در اصلاح PaO2 دارد؟',
          opts: [
            'شانت راست به چپ داخل ریوی (مثل ARDS شدید)',
            'کاهش تهویه آلوئولی (هیپوونتیلاسیون ناشی از مخدر)',
            'اختلال انتشار (فیبروز بینابینی ریه)',
            'کاهش فشار سهمی اکسیژن هوای دمی در ارتفاعات'
          ],
          answer: 0,
          explain: 'در شانت آناتومیک یا فیزیولوژیک شدید، خون بدون تماس با آلوئول‌های دارای تهویه عبور می‌کند، لذا اکسیژن ۱۰۰٪ قادر به اصلاح کامل هیپوکسمی نیست.',
          lesson: 'در شانت، گرادیان A-a افزایش یافته و به اکسیژن‌درمانی مقاوم است.',
          exams: ['پایان‌ترم بهمن ۱۴۰۲', 'جامع علوم پایه ۱۴۰۳']
        },
        {
          id: 'pulm-q9',
          num: 9,
          session: 's5',
          text: 'کدام نوع کارسینوم ریه بیشترین ارتباط را با سندرم پارانئوپلاستیک هایپرکلسمی (ترشح PTHrP) و کاویتاسیون مرکزی دارد؟',
          opts: [
            'کارسینوم سلول سنگفرشی (SCC)',
            'کارسینوم سلول کوچک (SCLC)',
            'آدنوکارسینوم محیطی ریه',
            'کارسینوم سلول بزرگ (Large Cell)'
          ],
          answer: 0,
          explain: 'کارسینوم سلول سنگفرشی (SCC) توموری مرکزی با تمایل به نکروز و کاویتاسیون است و با ترشح پپتید مرتبط با هورمون پاراتیروئید (PTHrP) هایپرکلسمی می‌دهد.',
          lesson: 'SCLC با SIADH و سندرم کوشینگ (ACTH) و میاستنی لامبرت-ایتون همراه است.',
          traps: ['هایپرکلسمی ناشی از PTHrP مربوط به SCC است، نه SCLC!'],
          exams: ['ورودی اسفند ۱۴۰۱', 'پایان‌ترم بهمن ۱۴۰۲', 'جامع علوم پایه ۱۴۰۳']
        },
        {
          id: 'pulm-q10',
          num: 10,
          session: 's3',
          text: 'در معاینه بیمار مبتلا به پنوموتوراکس فشارنده (Tension Pneumothorax)، کدام ترکیب بالینی دیده می‌شود؟',
          opts: [
            'دق هایپررزونان، کاهش صداهای تنفسی و انحراف تراشه به سمت مقابل',
            'دق مات، افزایش فرمیitus لمسی و انحراف تراشه به سمت ضایعه',
            'دق مات، کاهش صداهای تنفسی و انحراف تراشه به سمت مقابل',
            'دق طبیعی همراه با رال‌های کرپیتان قاعده ریه'
          ],
          answer: 0,
          explain: 'تجمع هوا با فشار مثبت در فضای پلور باعث هایپررزونانس در دق، خاموشی سمعی و شیفت مدیاستن و تراشه به سمت مقابل می‌شود.',
          exams: ['میانترم مهر ۱۴۰۲']
        },
        {
          id: 'pulm-q11',
          num: 11,
          session: 's4',
          text: 'کدام عامل باعث شیفت منحنی تجزیه اکسی‌هموگلوبین به سمت راست (کاهش میل ترکیبی هموگلوبین با اکسیژن و تسهیل آزادسازی O2 در بافت) می‌شود؟',
          opts: [
            'افزایش دما، افزایش PaCO2، کاهش pH و افزایش 2,3-BPG',
            'کاهش دما، آلکالوز تنفسی و کاهش 2,3-BPG',
            'مسمومیت با مونوکسید کربن (CO) و مت‌هموگلوبینمی',
            'حضور هموگلوبین جنینی (HbF)'
          ],
          answer: 0,
          explain: 'پدیده بور (Bohr effect): اسیدوز، هایپرکاپنی، تب و افزایش 2,3-BPG منحنی را به راست شیفت داده و P50 را افزایش می‌دهند.',
          exams: ['پایان‌ترم بهمن ۱۴۰۲']
        },
        {
          id: 'pulm-q12',
          num: 12,
          session: 's5',
          text: 'شایع‌ترین نوع بافت‌شناسی سرطان ریه در افراد غیرسیگاری و خانم‌ها که معمولاً در محیط ریه ایجاد می‌شود کدام است؟',
          opts: [
            'آدنوکارسینوم ریه',
            'کارسینوم سلول سنگفرشی (SCC)',
            'کارسینوم سلول کوچک (SCLC)',
            'مزوتلیومای بدخیم پلور'
          ],
          answer: 0,
          explain: 'آدنوکارسینوم شایع‌ترین سرطان اولیه ریه در افراد غیرسیگاری و زنان بوده و اغلب تظاهر محیطی دارد.',
          exams: ['جامع علوم پایه ۱۴۰۳']
        },
        {
          id: 'pulm-q13',
          num: 13,
          session: 's6',
          text: 'مهم‌ترین مکانیسم پاکسازی ذرات با قطر ۲ تا ۱۰ میکرومتر که در درخت تراکئوبرونشیال رسوب می‌کنند چیست؟',
          opts: [
            'پله برقی موکوسیلیاری (Mucociliary Escalator)',
            'فاگوسیتوز مستقیم توسط ماکروفاژهای آلوئولی',
            'تخریب آنزیمی توسط لیزوزیم بزاق در نازوفارنکس',
            'درناژ لنفاوی مستقیم به عقده‌های ناف ریه'
          ],
          answer: 0,
          explain: 'ذرات ۲ تا ۱۰ میکرون روی لایه موکوس برونش‌ها به دام افتاده و توسط حرکت مژک‌های اپیتلیوم تنفسی به سمت حلق رانده می‌شوند.',
          lesson: 'ذرات کوچکتر از ۲ میکرون به آلوئول‌ها رسیده و توسط ماکروفاژهای آلوئولی (Dust cells) فاگوسیت می‌شوند.',
          exams: ['میانترم مهر ۱۴۰۲']
        }
      ]
    }
  },
  'cardiology-tehran-fa': {
    slug: 'cardiology-tehran-fa',
    title: 'قلب و عروق · علوم پزشکی تهران · فارسی',
    qdata: {
      title: 'کورس قلب و عروق · دانشگاه علوم پزشکی تهران',
      sessions: [
        { id: 'c1', eyebrow: 'جلسه ۱', title: 'الکتروکاردیوگرافی و آریتمی‌های قلبی', color: 'rust' },
        { id: 'c2', eyebrow: 'جلسه ۲', title: 'سندرم‌های حاد کرونری (STEMI / NSTEMI)', color: 'teal' },
        { id: 'c3', eyebrow: 'جلسه ۳', title: 'بیماری‌های دریچه‌ای و سمع قلب', color: 'mustard' },
        { id: 'c4', eyebrow: 'جلسه ۴', title: 'نارسایی قلبی و کاردیومیوپاتی‌ها', color: 'navy' }
      ],
      questions: [
        {
          id: 'card-q1',
          num: 1,
          session: 'c1',
          text: 'در نوار قلب بیمار مبتلا به فیبریلاسیون دهلیزی (AF)، کدام یافته کلاسیک مشاهده می‌شود؟',
          opts: [
            'عدم وجود موج P مشخص همراه با فواصل R-R کاملاً نامنظم',
            'امواج دندانه‌اره‌ای منظم با سرعت دهلیزی ۳۰۰ ضربه در دقیقه',
            'افزایش تدریجی فاصله PR تا حذف یک کمپلکس QRS',
            'کمپلکس‌های QRS پهن و منظم با تفکیک دهلیزی-بطنی'
          ],
          answer: 0,
          explain: 'در AF به علت دپولاریزاسیون آشفته دهلیزها، موج P غایب بوده و پاسخ بطنی به‌صورت Irregularly Irregular است.',
          traps: ['امواج دندانه‌اره‌ای (Sawtooth) مربوط به فلاتر دهلیزی است، نه فیبریلاسیون دهلیزی.'],
          exams: ['میانترم قلب ۱۴۰۲', 'پایان‌ترم قلب ۱۴۰۲', 'جامع علوم پایه ۱۴۰۳']
        },
        {
          id: 'card-q2',
          num: 2,
          session: 'c2',
          text: 'صعود قطعه ST در لیدهای II، III و aVF بیانگر انفارکتوس حاد کدام دیواره قلب و انسداد کدام شریان است؟',
          opts: [
            'دیواره تحتانی (Inferior MI) — شریان کرونر راست (RCA)',
            'دیواره قدامی وسیع — شریان نزولی قدامی چپ (LAD)',
            'دیواره جانبی — شریان چرخشی چپ (LCX)',
            'سپتوم بین‌بطنی — شاخه‌های سپتال LAD'
          ],
          answer: 0,
          explain: 'لیدهای II، III و aVF دیواره تحتانی بطن چپ را نشان می‌دهند که در ۸۵٪ افراد توسط شریان کرونر راست (RCA) خونرسانی می‌شود.',
          exams: ['میانترم قلب ۱۴۰۲', 'پایان‌ترم قلب ۱۴۰۲', 'جامع علوم پایه ۱۴۰۳']
        },
        {
          id: 'card-q3',
          num: 3,
          session: 'c3',
          text: 'سوفل سیستولیک لوزی‌شکل (Crescendo-Decrescendo) در دومین فضای بین‌دنده‌ای راست که به شریان‌های کاروتید انتشار می‌یابد نشانه چیست؟',
          opts: [
            'تنگی دریچه آئورت (Aortic Stenosis)',
            'نارسایی دریچه میترال (Mitral Regurgitation)',
            'تنگی دریچه میترال (Mitral Stenosis)',
            'نارسایی دریچه آئورت (Aortic Regurgitation)'
          ],
          answer: 0,
          explain: 'تنگی آئورت سوفل جهشی میانه سیستول در کانون آئورت با انتشار به گردن (کاروتیدها) و نبض Parvus et Tardus ایجاد می‌کند.',
          exams: ['پایان‌ترم قلب ۱۴۰۲']
        },
        {
          id: 'card-q4',
          num: 4,
          session: 'c4',
          text: 'کدام دارو در نارسایی سیستولیک قلب با کسر جهشی کاهش‌یافته (HFrEF) مرگ‌ومیر را کاهش می‌دهد؟',
          opts: [
            'مهارکننده‌های SGLT2 (امپاگلیفلوزین) و بتابلاکرها (کارودیلول)',
            'دیگوکسین با دوز بالا',
            'بلوک‌کننده‌های کانال کلسیم غیر دی‌هیدروپیریدینی (وراپامیل)',
            'ضدالتهاب‌های غیراستروئیدی (NSAIDs)'
          ],
          answer: 0,
          explain: 'چهار ستون درمانی کاهش‌دهنده مرگ‌ومیر در HFrEF عبارتند از: ARNI/ACEi، بتابلاکرها، آنتاگونیست آلدوسترون (اسپیرونولاکتون) و SGLT2i.',
          exams: ['میانترم قلب ۱۴۰۲', 'پایان‌ترم قلب ۱۴۰۲']
        }
      ]
    }
  },
  'oralpath-tehran-fa': {
    slug: 'oralpath-tehran-fa',
    title: 'پاتولوژی دهان و فک · علوم پزشکی تهران · فارسی',
    qdata: {
      title: 'پاتولوژی دهان، فک و صورت · دانشکده دندانپزشکی تهران',
      sessions: [
        { id: 'd1', eyebrow: 'جلسه ۱', title: 'کیست‌ها و تومورهای ادنتوژنیک فکین', color: 'teal' },
        { id: 'd2', eyebrow: 'جلسه ۲', title: 'ضایعات پیش‌بدخیم و کارسینوم مخاط دهان', color: 'rust' },
        { id: 'd3', eyebrow: 'جلسه ۳', title: 'بیماری‌های غدد بزاقی و ضایعات وزیکولوبولوز', color: 'mustard' }
      ],
      questions: [
        {
          id: 'dent-q1',
          num: 1,
          session: 'd1',
          text: 'شایع‌ترین کیست ادنتوژنیک تکاملی که تاج دندان نهفته (به‌ویژه مولر سوم مندیبل) را در بر می‌گیرد کدام است؟',
          opts: [
            'کیست دنتی‌ژروس (فولیکولار)',
            'کیست پری‌آپیکال (رادیکولار)',
            'ادنتوژنیک کراتوسیست (OKC)',
            'آملوبلاستوما یونی‌سیستیک'
          ],
          answer: 0,
          explain: 'کیست دنتی‌ژروس به ناحیه سمنتوم-انامل (CEJ) دندان نهفته متصل شده و شایع‌ترین کیست ادنتوژنیک تکاملی است.',
          exams: ['پاتولوژی دهان ۱۴۰۲', 'بورد دندانپزشکی ۱۴۰۳', 'جامع دندانپزشکی ۱۴۰۲']
        },
        {
          id: 'dent-q2',
          num: 2,
          session: 'd2',
          text: 'کدام ضایعه مخاط دهان بیشترین پتانسیل تبدیل به کارسینوم سلول سنگفرشی (SCC) را دارد؟',
          opts: [
            'اریتروپلاکیا (Erythroplakia)',
            'لکوپلاکیای هموژن',
            'لیکن پلان رتیکولر',
            'استوماتیت نیکوتینی کام'
          ],
          answer: 0,
          explain: 'اریتروپلاکیا در بیش از ۹۰٪ موارد هنگام بیوپسی دارای دیسپلازی شدید، کارسینوم درجا یا SCC مهاجم است.',
          exams: ['پاتولوژی دهان ۱۴۰۲', 'بورد دندانپزشکی ۱۴۰۳', 'جامع دندانپزشکی ۱۴۰۲']
        },
        {
          id: 'dent-q3',
          num: 3,
          session: 'd3',
          text: 'شایع‌ترین تومور خوش‌خیم غدد بزاقی در غده پاروتید و غدد بزاقی فرعی کام کدام است؟',
          opts: [
            'پلئومورفیک آدنوما (Mixed Tumor)',
            'تومور وارتین (Warthin Tumor)',
            'موکواپیدرموئید کارسینوم',
            'آدنوئید سیستیک کارسینوم'
          ],
          answer: 0,
          explain: 'پلئومورفیک آدنوما شایع‌ترین تومور غدد بزاقی اصلی و فرعی است.',
          exams: ['پاتولوژی دهان ۱۴۰۲']
        }
      ]
    }
  }
};

const PREVIEW_SAVED_STATES: Record<string, any> = {
  'pulmonology-tehran-fa': {
    a: {
      // s1: 2/2 = 100% (green)
      'pulm-q1': { ch: 0, ok: true },
      'pulm-q2': { ch: 0, ok: true },
      // s2: 2/2 = 100% (green)
      'pulm-q3': { ch: 1, ok: false },
      'pulm-q4': { ch: 0, ok: true },
      // s3: 2/3 = 67% (yellow >=50%)
      'pulm-q5': { ch: 0, ok: true },
      'pulm-q6': { ch: 2, ok: false },
      // s4: 1/3 = 33% (orange <50%)
      'pulm-q7': { ch: 0, ok: true },
      // s5: 1/2 = 50% (yellow >=50%)
      'pulm-q9': { ch: 0, ok: true }
      // s6: 0/1 = 0% (gray)
    },
    m: {
      'pulm-q1': { n: 'ADA > 40 در پلورزی سلی بسیار کلیدی است' },
      'pulm-q3': { n: 'فرمول اسیدوز تنفسی حاد در مقابل مزمن مرور شود' },
      'pulm-q7': { n: '' }
    },
    att: [
      {
        id: Date.now() - 86400000 * 5,
        key: 'ورودی اسفند ۱۴۰۱',
        title: 'ورودی اسفند ۱۴۰۱',
        order: ['pulm-q1', 'pulm-q2', 'pulm-q4', 'pulm-q5', 'pulm-q7'],
        ans: { 'pulm-q1': 0, 'pulm-q2': 0, 'pulm-q4': 1, 'pulm-q5': 0, 'pulm-q7': 0 },
        dur: 215000
      },
      {
        id: Date.now() - 86400000 * 3,
        key: 'میانترم مهر ۱۴۰۲',
        title: 'میانترم مهر ۱۴۰۲',
        order: ['pulm-q1', 'pulm-q3', 'pulm-q4', 'pulm-q5', 'pulm-q7', 'pulm-q10'],
        ans: { 'pulm-q1': 0, 'pulm-q3': 1, 'pulm-q4': 0, 'pulm-q5': 0, 'pulm-q7': 0, 'pulm-q10': 0 },
        dur: 248000
      },
      {
        id: Date.now() - 86400000 * 1,
        key: 'پایان‌ترم بهمن ۱۴۰۲',
        title: 'پایان‌ترم بهمن ۱۴۰۲',
        order: ['pulm-q1', 'pulm-q2', 'pulm-q3', 'pulm-q5', 'pulm-q6', 'pulm-q8', 'pulm-q9'],
        ans: { 'pulm-q1': 0, 'pulm-q2': 0, 'pulm-q3': 0, 'pulm-q5': 0, 'pulm-q6': 0, 'pulm-q8': 0, 'pulm-q9': 0 },
        dur: 265000
      }
    ],
    draft: null,
    last: '/'
  },
  'cardiology-tehran-fa': {
    a: {
      'card-q1': { ch: 0, ok: true },
      'card-q2': { ch: 0, ok: true },
      'card-q3': { ch: 1, ok: false }
    },
    m: {
      'card-q2': { n: 'لیدهای تحتانی II, III, aVF -> RCA' }
    },
    att: [
      {
        id: Date.now() - 86400000 * 4,
        key: 'میانترم قلب ۱۴۰۲',
        title: 'میانترم قلب ۱۴۰۲',
        order: ['card-q1', 'card-q2', 'card-q4'],
        ans: { 'card-q1': 0, 'card-q2': 0, 'card-q4': 1 },
        dur: 135000
      },
      {
        id: Date.now() - 86400000 * 2,
        key: 'پایان‌ترم قلب ۱۴۰۲',
        title: 'پایان‌ترم قلب ۱۴۰۲',
        order: ['card-q1', 'card-q2', 'card-q3', 'card-q4'],
        ans: { 'card-q1': 0, 'card-q2': 0, 'card-q3': 0, 'card-q4': 0 },
        dur: 162000
      }
    ],
    draft: null,
    last: '/'
  },
  'oralpath-tehran-fa': {
    a: {
      'dent-q1': { ch: 0, ok: true },
      'dent-q2': { ch: 0, ok: true }
    },
    m: {
      'dent-q2': { n: 'اریتروپلاکیا بالاترین ریسک بدخیمی را دارد' }
    },
    att: [
      {
        id: Date.now() - 86400000 * 2,
        key: 'پاتولوژی دهان ۱۴۰۲',
        title: 'پاتولوژی دهان ۱۴۰۲',
        order: ['dent-q1', 'dent-q2', 'dent-q3'],
        ans: { 'dent-q1': 0, 'dent-q2': 0, 'dent-q3': 1 },
        dur: 118000
      }
    ],
    draft: null,
    last: '/'
  }
};

let previewStudentProfile = {
  universityId: '140211400',
  username: '140211400',
  fullName: 'دکتر آریا راد',
  major: 'Medicine',
  term: '6',
  referralCode: '',
  myReferralCode: 'QNQ-74920',
  referredCount: 4
};

function buildCourseRichSummary(slug: string) {
  const cObj = PREVIEW_COURSES[slug];
  const st = PREVIEW_SAVED_STATES[slug] || { a: {}, m: {}, att: [] };
  const qs = cObj?.qdata.questions || [];
  const sessions = cObj?.qdata.sessions || [];
  const byId: Record<string, any> = {};
  qs.forEach(q => {
    byId[q.id] = q;
  });

  let answered = 0;
  let correct = 0;
  let wrong = 0;
  let repTotal = 0;
  let repOk = 0;

  qs.forEach(q => {
    const isRep = Array.isArray(q.exams) && q.exams.length >= 3;
    if (isRep) repTotal++;
    const a = st.a?.[q.id];
    if (a) {
      answered++;
      if (a.ok) {
        correct++;
        if (isRep) repOk++;
      } else {
        wrong++;
      }
    }
  });

  const mKeys = Object.keys(st.m || {});
  const notes = mKeys.filter(k => st.m[k]?.n && String(st.m[k].n).trim()).length;

  const sessionsBreakdown = sessions.map(s => {
    const sQs = qs.filter(q => q.session === s.id);
    let ans = 0;
    let ok = 0;
    let wr = 0;
    sQs.forEach(q => {
      const a = st.a?.[q.id];
      if (a) {
        ans++;
        if (a.ok) ok++;
        else wr++;
      }
    });
    const comp = sQs.length ? Math.round((ans / sQs.length) * 100) : 0;
    const acc = ans ? Math.round((ok / ans) * 100) : null;
    return {
      id: s.id,
      title: s.title,
      eyebrow: s.eyebrow,
      color: s.color,
      total: sQs.length,
      ans,
      ok,
      wr,
      comp,
      acc
    };
  });

  const attempts = (st.att || []).map((at: any) => {
    const tot = (at.order || []).length || 1;
    let ok = 0;
    let wr = 0;
    let blank = 0;
    (at.order || []).forEach((qid: string) => {
      const ch = at.ans?.[qid];
      if (ch === undefined || ch === null) blank++;
      else if (byId[qid] && ch === byId[qid].answer) ok++;
      else wr++;
    });
    const pct = Math.round((ok / tot) * 100);
    const netPct = Math.max(-33, Math.round(((ok - wr / 3) / tot) * 100));
    const durMs = at.dur || 0;
    const paceSec = durMs && tot ? Math.round(durMs / tot / 1000) : 35;
    return {
      id: at.id,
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

  return {
    course: slug,
    title: cObj?.title || slug,
    answered,
    correct,
    wrong,
    saved: mKeys.length,
    notes,
    examsCount: attempts.length,
    totalQuestions: qs.length,
    repTotal,
    repOk,
    sessions: sessionsBreakdown,
    attempts,
    updatedAt: new Date().toISOString()
  };
}

function getPreviewAllCoursesSummary() {
  return {
    byCourse: Object.keys(PREVIEW_COURSES).map(slug => buildCourseRichSummary(slug))
  };
}

export async function handlePreviewProxy(req: NextRequest, action: string | null) {
  const coursesList = Object.values(PREVIEW_COURSES).map(c => ({
    slug: c.slug,
    title: c.title
  }));

  if (action === 'courses') {
    return NextResponse.json({
      isPreviewBackend: true,
      demoAdminPath: getAdminPath(process.env),
      courses: coursesList,
      broadcast: previewBroadcast,
      loginBanner: previewLoginBanner
    });
  }

  let body: any = {};
  if (req.method === 'POST') {
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }
  }

  if (action === 'login' || action === 'register') {
    const isGuest = !!body.guest;
    const chosenSlug =
      body.course && PREVIEW_COURSES[body.course]
        ? body.course
        : 'pulmonology-tehran-fa';

    if (action === 'register') {
      previewStudentProfile = {
        ...previewStudentProfile,
        universityId: String(body.username || previewStudentProfile.universityId).trim(),
        username: String(body.username || previewStudentProfile.username).trim(),
        fullName: String(body.fullName || previewStudentProfile.fullName).trim(),
        major: String(body.major || previewStudentProfile.major).trim(),
        term: String(body.term || previewStudentProfile.term).trim()
      };
      return NextResponse.json({
        isPreviewBackend: true,
        requiresCourseSelection: true,
        preAuthToken: `preview_tok_${chosenSlug}`,
        username: previewStudentProfile.username,
        fullName: previewStudentProfile.fullName,
        myReferralCode: previewStudentProfile.myReferralCode,
        allowedCourses: coursesList
      });
    }

    if (body.mode === 'verify_credentials' || (!body.course && !isGuest)) {
      if (body.username) {
        previewStudentProfile.username = String(body.username).trim();
        previewStudentProfile.universityId = previewStudentProfile.username;
      }
      return NextResponse.json({
        isPreviewBackend: true,
        requiresCourseSelection: true,
        preAuthToken: `preview_tok_${chosenSlug}`,
        username: previewStudentProfile.username,
        fullName: previewStudentProfile.fullName,
        myReferralCode: previewStudentProfile.myReferralCode,
        allowedCourses: coursesList
      });
    }

    const cObj = PREVIEW_COURSES[chosenSlug] || PREVIEW_COURSES['pulmonology-tehran-fa'];
    return NextResponse.json({
      isPreviewBackend: true,
      token: isGuest ? `preview_guest_${cObj.slug}` : `preview_tok_${cObj.slug}`,
      course: cObj.slug,
      courseTitle: cObj.title,
      username: isGuest ? 'GUEST' : previewStudentProfile.username,
      fullName: isGuest ? 'Guest User' : previewStudentProfile.fullName,
      major: previewStudentProfile.major,
      term: previewStudentProfile.term,
      myReferralCode: previewStudentProfile.myReferralCode,
      referredCount: previewStudentProfile.referredCount,
      allowedCourses: coursesList,
      savedProgress: PREVIEW_SAVED_STATES[cObj.slug] || null,
      allCoursesSummary: getPreviewAllCoursesSummary(),
      guest: isGuest,
      qdata: cObj.qdata
    });
  }

  if (action === 'qdata') {
    const auth = req.headers.get('authorization') || '';
    const tok = auth.replace(/^Bearer\s+/i, '').trim();
    const isGuest = tok.startsWith('preview_guest_');
    const slugFromTok = tok.replace(/^preview_(tok|guest)_/, '');
    const activeSlug = PREVIEW_COURSES[slugFromTok] ? slugFromTok : 'pulmonology-tehran-fa';
    const cObj = PREVIEW_COURSES[activeSlug];

    return NextResponse.json({
      isPreviewBackend: true,
      course: cObj.slug,
      courseTitle: cObj.title,
      username: isGuest ? 'GUEST' : previewStudentProfile.username,
      fullName: isGuest ? 'Guest User' : previewStudentProfile.fullName,
      major: previewStudentProfile.major,
      term: previewStudentProfile.term,
      referralCode: previewStudentProfile.referralCode,
      myReferralCode: previewStudentProfile.myReferralCode,
      referredCount: previewStudentProfile.referredCount,
      allowedCourses: coursesList,
      savedProgress: PREVIEW_SAVED_STATES[cObj.slug] || null,
      allCoursesSummary: getPreviewAllCoursesSummary(),
      guest: isGuest,
      watermark: `${previewStudentProfile.username} • ${cObj.slug.toUpperCase()}`,
      qdata: cObj.qdata
    });
  }

  if (action === 'profile') {
    return NextResponse.json({
      isPreviewBackend: true,
      ok: true,
      success: true,
      user: previewStudentProfile,
      username: previewStudentProfile.username,
      fullName: previewStudentProfile.fullName,
      major: previewStudentProfile.major,
      term: previewStudentProfile.term,
      referralCode: previewStudentProfile.referralCode,
      myReferralCode: previewStudentProfile.myReferralCode,
      referredCount: previewStudentProfile.referredCount,
      allowedCourses: coursesList,
      allCoursesSummary: getPreviewAllCoursesSummary(),
      deviceReset: {
        canReset: true,
        daysRemaining: 0,
        lastDeviceReset: null
      }
    });
  }

  if (action === 'update_profile') {
    previewStudentProfile = {
      ...previewStudentProfile,
      fullName: String(body.fullName || previewStudentProfile.fullName).trim(),
      major: String(body.major || previewStudentProfile.major).trim(),
      term: String(body.term || previewStudentProfile.term).trim(),
      referralCode: String(body.referralCode ?? previewStudentProfile.referralCode).trim()
    };
    return NextResponse.json({
      ok: true,
      success: true,
      profile: previewStudentProfile,
      ...previewStudentProfile
    });
  }

  if (action === 'reset_device') {
    return NextResponse.json({ ok: true, success: true });
  }

  if (action === 'redeem_license') {
    return NextResponse.json({
      ok: true,
      success: true,
      allowedCourses: coursesList
    });
  }

  if (action === 'sync_progress') {
    const slug = body.course || 'pulmonology-tehran-fa';
    if (body.state && typeof body.state === 'object') {
      PREVIEW_SAVED_STATES[slug] = body.state;
    }
    return NextResponse.json({
      ok: true,
      success: true,
      updatedAt: new Date().toISOString(),
      allCoursesSummary: getPreviewAllCoursesSummary()
    });
  }

  if (action === 'ping') {
    return NextResponse.json({ ok: true, broadcast: previewBroadcast });
  }

  return NextResponse.json({ ok: true });
}

let previewBroadcast = '';
let previewLoginBanner = '';
let previewAdminRows: any[] = [
  {
    license: 'MED-TEHRAN-994120',
    course: 'ALL',
    user: '140211400',
    full_name: 'دکتر آریا راد',
    major: 'Medicine',
    term: '6',
    referral_code: '',
    my_referral_code: 'QNQ-74920',
    referred_count: 4,
    status: 'ACTIVE',
    is_online_now: 1,
    has_password: 1,
    used_devices: 1,
    max_devices: 0,
    logins: 18,
    last_login: new Date().toISOString(),
    last_online: new Date().toISOString(),
    expires_at: null,
    progress_answered: 13,
    progress_correct: 11,
    progress_wrong: 2,
    progress_saved: 5,
    progress_exams: 6,
    user_has_all: 1,
    user_courses: ['pulmonology-tehran-fa', 'cardiology-tehran-fa', 'oralpath-tehran-fa']
  },
  {
    license: 'DENT-TEHRAN-558210',
    course: 'oralpath-tehran-fa',
    user: '140222801',
    full_name: 'دکتر سارا محمدی',
    major: 'Dentistry',
    term: '5',
    referral_code: 'QNQ-74920',
    my_referral_code: 'QNQ-88312',
    referred_count: 1,
    status: 'ACTIVE',
    is_online_now: 0,
    has_password: 1,
    used_devices: 1,
    max_devices: 1,
    logins: 7,
    last_login: new Date(Date.now() - 3600000 * 5).toISOString(),
    last_online: new Date(Date.now() - 3600000 * 5).toISOString(),
    expires_at: null,
    progress_answered: 8,
    progress_correct: 7,
    progress_wrong: 1,
    progress_saved: 2,
    progress_exams: 2,
    user_has_all: 0,
    user_courses: ['oralpath-tehran-fa']
  },
  {
    license: 'PULM-FREE-773190',
    course: 'pulmonology-tehran-fa',
    user: '--- FREE ---',
    full_name: '',
    major: '',
    term: '',
    referral_code: '',
    my_referral_code: '',
    referred_count: 0,
    status: 'UNUSED',
    is_online_now: 0,
    has_password: 0,
    used_devices: 0,
    max_devices: 1,
    logins: 0,
    last_login: null,
    last_online: null,
    expires_at: null,
    progress_answered: 0,
    progress_correct: 0,
    progress_wrong: 0,
    progress_saved: 0,
    progress_exams: 0,
    user_has_all: 0,
    user_courses: ['pulmonology-tehran-fa']
  }
];

const previewLockedCourses = new Set<string>();
const previewCourseRawMap: Record<string, string> = {};
const previewLogs: any[] = [
  {
    id: 1,
    logged_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
    username: '140211400',
    course: 'pulmonology-tehran-fa',
    ip: '127.0.0.1 [LOGIN_OK]',
    user_agent: 'Chrome / Dev Preview'
  },
  {
    id: 2,
    logged_at: new Date(Date.now() - 3600000 * 2).toISOString().replace('T', ' ').slice(0, 19),
    username: '140222801',
    course: 'oralpath-tehran-fa',
    ip: '127.0.0.1 [REGISTERED]',
    user_agent: 'Safari / iOS'
  }
];
const previewBackups: { name: string; sizeKb: number; mtime: string }[] = [
  {
    name: 'qnq_side_demo_backup.sqlite',
    sizeKb: 128,
    mtime: new Date().toISOString()
  }
];

export async function handlePreviewAdminApi(req: NextRequest, subPath: string): Promise<NextResponse> {
  let body: any = {};
  if (req.method === 'POST') {
    try {
      body = await req.json();
    } catch (e) {}
  }

  if (subPath === 'ui-login') {
    return NextResponse.json({ ok: true, success: true });
  }
  if (subPath === 'ui-logout') {
    return NextResponse.json({ ok: true });
  }
  if (subPath === 'overview') {
    const courses = Object.values(PREVIEW_COURSES).map((c, idx) => ({
      slug: c.slug,
      qCount: c.qdata.questions.length,
      sizeKb: 18 + idx * 4,
      mtimeMs: Date.now() - idx * 86400000,
      locked: previewLockedCourses.has(c.slug)
    }));
    return NextResponse.json({
      ok: true,
      broadcast: previewBroadcast,
      loginBanner: previewLoginBanner,
      stats: {
        onlineNow: previewAdminRows.filter(r => r.is_online_now === 1).length,
        active: previewAdminRows.filter(r => r.status === 'ACTIVE').length,
        unused: previewAdminRows.filter(r => r.status === 'UNUSED').length,
        registeredPass: previewAdminRows.filter(r => Number(r.has_password) === 1).length,
        totalLogins: 25 + previewLogs.length,
        blockedAttempts: previewLogs.filter(l => String(l.ip || '').includes('BLOCKED')).length
      },
      health: {
        cpuPct: 4,
        ramText: '0.4/2.0 GB',
        usedMemPct: 21,
        diskPct: '18%',
        uptime: '3d 14h'
      },
      todayAnalytics: {
        dateTehran: new Date().toISOString().slice(0, 10),
        todayLogins: 14,
        todayUniqueUsers: 2,
        todayRegistrations: 1,
        todayBlocked: 0,
        todayByCourse: courses.map((c, i) => ({
          course: c.slug,
          logins: Math.max(2, 8 - i * 2),
          uniqueUsers: Math.max(1, 3 - i),
          cnt: Math.max(2, 8 - i * 2),
          uniq: Math.max(1, 3 - i)
        })),
        hourly: [0, 0, 0, 0, 0, 0, 1, 2, 4, 6, 5, 3, 4, 7, 5, 3, 2, 4, 6, 3, 2, 1, 0, 0],
        hourlyActivity: [0, 0, 0, 0, 0, 0, 1, 2, 4, 6, 5, 3, 4, 7, 5, 3, 2, 4, 6, 3, 2, 1, 0, 0]
      },
      rows: previewAdminRows,
      courses,
      logs: previewLogs,
      backups: previewBackups
    });
  }

  if (subPath === 'ui-generate') {
    const count = Math.min(50, Math.max(1, Number(body.count) || 1));
    const course = String(body.course || 'ALL').trim().toLowerCase();
    const days = Number(body.days) || 0;
    const preUser = String(body.username || '').trim().toLowerCase() || '';
    const note = String(body.note || '').trim();
    const expiresAt = days > 0 ? new Date(Date.now() + days * 86400000).toISOString().replace('T', ' ').slice(0, 19) : null;
    const prefix = course === 'all' ? 'ALL' : course.slice(0, 3).toUpperCase();
    const generated: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = `${prefix}-${Math.random().toString(16).slice(2, 8).toUpperCase()}-${Math.random().toString(16).slice(2, 8).toUpperCase()}`;
      generated.push(code);
      previewAdminRows.unshift({
        license: code,
        course,
        user: preUser || '--- FREE ---',
        note,
        full_name: '',
        major: '',
        term: '',
        referral_code: '',
        my_referral_code: preUser ? `QNQ-${Math.floor(10000 + Math.random() * 89999)}` : '',
        referred_count: 0,
        status: preUser ? 'ACTIVE' : 'UNUSED',
        is_online_now: 0,
        has_password: 0,
        used_devices: 0,
        max_devices: course === 'all' ? 0 : Number(body.maxDevices ?? 1),
        logins: 0,
        last_login: null,
        last_online: null,
        expires_at: expiresAt,
        progress_answered: 0,
        progress_correct: 0,
        progress_wrong: 0,
        progress_saved: 0,
        progress_exams: 0,
        user_has_all: course === 'all' ? 1 : 0,
        user_courses: course === 'all' ? Object.keys(PREVIEW_COURSES) : [course]
      });
    }
    return NextResponse.json({ ok: true, course, licenses: generated });
  }

  if (subPath === 'ui-user-history') {
    const username = req.nextUrl.searchParams.get('username') || '';
    const license = req.nextUrl.searchParams.get('license') || '';
    const row = previewAdminRows.find(r => r.license === license || r.user === username);
    return NextResponse.json({
      users: row ? [{
        username: row.user,
        course: row.course,
        full_name: row.full_name,
        major: row.major,
        term: row.term,
        referral_code: row.referral_code,
        my_referral_code: row.my_referral_code,
        devices: row.used_devices ? '["preview-device-1"]' : '[]',
        last_device_reset: row.last_device_reset || null,
        last_seen: row.last_online || new Date().toISOString()
      }] : [],
      logs: previewLogs.filter(l => !username || l.username === username),
      progress: []
    });
  }

  if (subPath === 'ui-pm2-logs' || subPath === 'ui-logs') {
    return NextResponse.json({
      ok: true,
      outLog: '[PM2 Preview] Medical QnQ Side Server running in Dev Demo Preview mode.\n[HTTP] GET /courses 200 1.4ms\n[HTTP] POST /sync-progress 200 2.1ms',
      errLog: 'No errors recorded.'
    });
  }

  if (subPath === 'ui-course-raw') {
    const slug = req.nextUrl.searchParams.get('slug') || '';
    const cObj = PREVIEW_COURSES[slug];
    if (!cObj) return NextResponse.json({ error: 'File not found' }, { status: 404 });
    const raw = previewCourseRawMap[slug] || `window.QDATA = ${JSON.stringify(cObj.qdata, null, 2)};\n`;
    if (req.nextUrl.searchParams.get('download') === '1') {
      return new NextResponse(raw, {
        status: 200,
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Content-Disposition': `attachment; filename="${slug}.js"`
        }
      });
    }
    return NextResponse.json({ slug, content: raw });
  }

  if (subPath === 'ui-upload-course') {
    const filename = String(body.filename || '').toLowerCase();
    const content = String(body.content || '');
    if (!filename.endsWith('.js') || !content) {
      return NextResponse.json({ error: 'Only valid .js files allowed' }, { status: 400 });
    }
    const slug = filename.replace(/\.js$/i, '');
    previewCourseRawMap[slug] = content;
    const qCount = PREVIEW_COURSES[slug]?.qdata?.questions?.length || 1;
    return NextResponse.json({ ok: true, filename, qCount });
  }

  if (subPath === 'ui-delete-course') {
    return NextResponse.json({ ok: true });
  }

  if (subPath === 'ui-create-backup-now') {
    const name = `manual_backup_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.sqlite`;
    previewBackups.unshift({ name, sizeKb: 132, mtime: new Date().toISOString() });
    return NextResponse.json({ ok: true, name });
  }

  if (subPath === 'ui-restore-backup' || subPath === 'ui-import-db') {
    return NextResponse.json({ ok: true });
  }

  if (subPath === 'ui-backup-db') {
    return new NextResponse('SQLite format 3\0 (Demo Preview Snapshot)', {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="qnq_side_demo_${new Date().toISOString().slice(0, 10)}.sqlite"`
      }
    });
  }

  if (subPath === 'ui-action') {
    const act = body.action;
    if (act === 'set_broadcast') {
      previewBroadcast = String(body.text ?? body.message ?? '').trim();
      return NextResponse.json({ ok: true, broadcast: previewBroadcast });
    }
    if (act === 'set_login_banner') {
      previewLoginBanner = String(body.text ?? body.message ?? '').trim();
      return NextResponse.json({ ok: true, loginBanner: previewLoginBanner });
    }
    if (act === 'toggle_course_lock') {
      const slug = String(body.slug || '').trim().toLowerCase();
      if (previewLockedCourses.has(slug)) previewLockedCourses.delete(slug);
      else previewLockedCourses.add(slug);
      return NextResponse.json({ ok: true, locked: previewLockedCourses.has(slug) });
    }
    if (act === 'edit_row') {
      const idx = previewAdminRows.findIndex(r => r.license === body.license);
      if (idx !== -1) {
        const nextUser = String(body.newUser || body.username || '').trim() || previewAdminRows[idx].user || '--- FREE ---';
        previewAdminRows[idx] = {
          ...previewAdminRows[idx],
          user: nextUser,
          note: body.note ?? previewAdminRows[idx].note,
          full_name: body.fullName ?? previewAdminRows[idx].full_name,
          major: body.major ?? previewAdminRows[idx].major,
          term: body.term ?? previewAdminRows[idx].term,
          referral_code: body.referralCode ?? previewAdminRows[idx].referral_code,
          max_devices: body.maxDevices ?? previewAdminRows[idx].max_devices,
          expires_at: body.expiresAt ?? null,
          has_password: body.clearPassword ? 0 : (body.newPassword ? 1 : previewAdminRows[idx].has_password),
          user_has_all: typeof body.grantAllCourses === 'boolean' ? (body.grantAllCourses ? 1 : 0) : previewAdminRows[idx].user_has_all,
          user_courses: Array.isArray(body.selectedCourses) ? body.selectedCourses : previewAdminRows[idx].user_courses,
          status: nextUser !== '--- FREE ---' && previewAdminRows[idx].status === 'UNUSED' ? 'ACTIVE' : previewAdminRows[idx].status
        };
      }
      return NextResponse.json({ ok: true });
    }
    if (act === 'extend_ttl') {
      const row = previewAdminRows.find(r => r.license === body.license);
      if (row) {
        const base = row.expires_at ? new Date(row.expires_at).getTime() : Date.now();
        row.expires_at = new Date(Math.max(base, Date.now()) + (Number(body.days) || 7) * 86400000).toISOString().replace('T', ' ').slice(0, 19);
      }
      return NextResponse.json({ ok: true });
    }
    if (act === 'ban' || act === 'unban' || act === 'reset' || act === 'clear_password' || act === 'delete') {
      const idx = previewAdminRows.findIndex(r => r.license === body.license);
      if (idx !== -1) {
        if (act === 'ban') previewAdminRows[idx].status = 'BANNED';
        if (act === 'unban') previewAdminRows[idx].status = previewAdminRows[idx].user === '--- FREE ---' ? 'UNUSED' : 'ACTIVE';
        if (act === 'reset') previewAdminRows[idx].used_devices = 0;
        if (act === 'clear_password') previewAdminRows[idx].has_password = 0;
        if (act === 'delete') previewAdminRows.splice(idx, 1);
      }
      return NextResponse.json({ ok: true });
    }
    if (act === 'purge_unused') {
      const before = previewAdminRows.length;
      previewAdminRows = previewAdminRows.filter(r => r.status !== 'UNUSED');
      return NextResponse.json({ ok: true, deleted: before - previewAdminRows.length });
    }
    if (act === 'clear_old_logs') {
      return NextResponse.json({ ok: true, deleted: 0 });
    }
    if (act === 'bulk' && Array.isArray(body.licenses)) {
      const sub = body.subAction;
      for (const lic of body.licenses) {
        const idx = previewAdminRows.findIndex(r => r.license === lic);
        if (idx === -1) continue;
        if (sub === 'reset') previewAdminRows[idx].used_devices = 0;
        if (sub === 'clear_pass') previewAdminRows[idx].has_password = 0;
        if (sub === 'ban') previewAdminRows[idx].status = 'BANNED';
        if (sub === 'unban') previewAdminRows[idx].status = previewAdminRows[idx].user === '--- FREE ---' ? 'UNUSED' : 'ACTIVE';
        if (sub === 'extend7' || sub === 'extend30') {
          const days = sub === 'extend30' ? 30 : 7;
          previewAdminRows[idx].expires_at = new Date(Date.now() + days * 86400000).toISOString().replace('T', ' ').slice(0, 19);
        }
        if (sub === 'delete') previewAdminRows.splice(idx, 1);
      }
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: true });
}

