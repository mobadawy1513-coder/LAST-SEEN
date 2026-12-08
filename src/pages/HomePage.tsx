import { Link } from 'react-router-dom';
import {
  Lock,
  KeyRound,
  Eye,
  Clock,
  MessageSquareReply,
  Share2,
  SlidersHorizontal,
  PenLine,
  MailOpen,
  LogIn,
  UserPlus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

const STEPS = [
  {
    num: '1',
    title: 'اكتب رسالتك',
    desc: 'اختر تصميم الورقة واكتب كلماتك السرية، ليتم تشفيرها فوراً داخل جهازك قبل مغادرتها.',
  },
  {
    num: '2',
    title: 'أنشئ الرابط وكلمة المرور',
    desc: 'حدّد كلمة المرور وعدد المشاهدات ومدة الصلاحية، لتحصل على رابط سري فريد.',
  },
  {
    num: '3',
    title: 'شاركهما مع الشخص المطلوب',
    desc: 'أرسل الرابط عبر واتساب أو مشاركة الهاتف، ولا يمكن لأحد قراءتها إلا بالاسم وكلمة المرور.',
  },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'التشفير من طرف إلى طرف',
    desc: 'تشفير حقيقي AES-256-GCM مع اشتقاق مفاتيح Argon2id داخل جهازك؛ لا تُخزّن الرسالة أو مفتاحها أبداً.',
  },
  {
    icon: KeyRound,
    title: 'كلمة مرور لكل رسالة',
    desc: 'كل رسالة مقفلة بكلمة مرور مستقلة وملح عشوائي فريد مع حماية تلقائية ضد محاولات التخمين.',
  },
  {
    icon: Eye,
    title: 'تحديد عدد المشاهدات',
    desc: 'اختر القراءة مرة واحدة أو عدداً محدداً، ويُستهلك العداد ذرياً فقط عند نجاح فتح الرسالة.',
  },
  {
    icon: Clock,
    title: 'انتهاء الصلاحية',
    desc: 'حدد عمراً زمنياً للرسالة من 10 دقائق وحتى مدة مخصصة لتُغلق تلقائياً بعد انتهائها.',
  },
  {
    icon: MessageSquareReply,
    title: 'الردود السرية',
    desc: 'اسمح للمستلم بإرسال رد سري مستقل بتشفير منفصل وكلمة مرور جديدة خاصة به.',
  },
  {
    icon: Share2,
    title: 'مشاركة واتساب',
    desc: 'رسالة واتساب جاهزة ومنسقة، مع خيار إرسال الرابط وكلمة المرور منفصلين لخصوصية أعلى.',
  },
  {
    icon: SlidersHorizontal,
    title: 'التحكم في الرسائل',
    desc: 'لوحة تحكم كاملة لمتابعة الحالة والمشاهدات وإلغاء أو حذف أي رسالة في أي وقت.',
  },
];

export function HomePage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-8 space-y-24">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-purple-500/20 bg-gradient-to-b from-[#131733]/85 via-[#0d1024]/85 to-[#070811]/90 p-8 sm:p-14 text-center shadow-glow">
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-96 rounded-full bg-purple-600/25 blur-3xl" />

        <div className="relative mx-auto max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-500/10 px-4 py-1.5 text-xs font-semibold text-purple-200">
            <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
            <span>LAST SEEN — رسالتك سرّك، ورابطك مفتاحها</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black leading-tight text-white">
            «بعض الكلمات لا يجب أن يقرأها الجميع»
          </h1>

          <p className="mx-auto max-w-2xl text-base sm:text-lg leading-relaxed text-slate-300">
            «اكتب رسالتك، اقفلها بكلمة مرور، وشاركها مع الشخص الذي تريد أن يقرأها فقط»
          </p>

          {/* Required 4 Action Buttons */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <Link to="/compose" className="btn-primary text-base px-6 py-3.5">
              <PenLine className="h-5 w-5" />
              <span>إنشاء رسالة سرية</span>
            </Link>

            <Link to="/open" className="btn-secondary text-base px-6 py-3.5">
              <MailOpen className="h-5 w-5 text-purple-300" />
              <span>فتح رسالة سرية</span>
            </Link>

            {!user ? (
              <>
                <Link to="/login" className="btn-secondary text-sm px-5 py-3.5">
                  <LogIn className="h-4 w-4 text-purple-300" />
                  <span>تسجيل الدخول</span>
                </Link>
                <Link to="/register" className="btn-secondary text-sm px-5 py-3.5 border-fuchsia-400/35">
                  <UserPlus className="h-4 w-4 text-fuchsia-300" />
                  <span>إنشاء حساب</span>
                </Link>
              </>
            ) : (
              <Link to="/dashboard" className="btn-secondary text-sm px-5 py-3.5 border-fuchsia-400/35">
                <Lock className="h-4 w-4 text-fuchsia-300" />
                <span>الذهاب إلى لوحة التحكم</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 3-Step How It Works */}
      <section className="space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">كيف يعمل LAST SEEN؟</h2>
          <p className="text-sm sm:text-base text-slate-400">
            ثلاث خطوات بسيطة لإرسال رسالة سرية مشفرة بالكامل
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.num}
              className="glass-card rounded-2xl p-6 space-y-4 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-600 to-fuchsia-600 text-xl font-black text-white shadow-glow">
                {step.num}
              </div>
              <h3 className="text-lg font-bold text-white">{step.title}</h3>
              <p className="text-sm leading-relaxed text-slate-400">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features Grid */}
      <section className="space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">مميزات الخصوصية والأمان</h2>
          <p className="text-sm sm:text-base text-slate-400">
            مصممة لحماية كلماتك على الويب وتطبيق أندرويد بالهوية نفسها
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="glass-card rounded-2xl p-6 space-y-3 hover:border-purple-400/40 transition-colors"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/15 border border-purple-400/25 text-purple-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-white">{feat.title}</h3>
                <p className="text-sm leading-relaxed text-slate-400">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
