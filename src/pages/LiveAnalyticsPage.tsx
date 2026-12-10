import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  Clock,
  Globe,
  Mail,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  TrendingUp,
  Users,
  Eye,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePresence } from '@/contexts/PresenceContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { formatArabicDate } from '@/lib/constants';

interface HourlyPoint {
  hour_bucket: string;
  peak_online: number;
  visits: number;
}

interface TopUserItem {
  id: string;
  display_name: string;
  email: string;
  letters_count: number;
  total_views_received: number;
}

interface LiveAnalyticsData {
  peak_online: number;
  peak_online_at: string | null;
  today_peak_online: number;
  total_visits: number;
  total_users: number;
  total_letters: number;
  active_letters: number;
  letters_24h: number;
  opens_24h: number;
  busiest_hour: HourlyPoint | null;
  hourly_24h: HourlyPoint[];
  top_users: TopUserItem[];
}

function formatHourOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ar-EG', { hour: '2-digit', minute: '2-digit' }).format(d);
}

export function LiveAnalyticsPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const { onlineNow, webOnline, androidOnline, usersOnline, guestsOnline, isConnected } =
    usePresence();

  const [data, setData] = useState<LiveAnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured) return;
    setLoading(true);
    setError('');
    try {
      const { data: res, error: rpcErr } = await supabase.rpc('get_live_analytics_dashboard');
      if (rpcErr) throw new Error(rpcErr.message);
      setData(res as LiveAnalyticsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الإحصائيات المباشرة.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  // Auto-refresh DB aggregates every 20 seconds while viewing this page
  useEffect(() => {
    if (!isAdmin) return;
    const timer = setInterval(() => {
      void loadAnalytics();
    }, 20000);
    return () => clearInterval(timer);
  }, [isAdmin, loadAnalytics]);

  if (authLoading) {
    return (
      <div className="p-16 text-center text-sm text-slate-400">
        جاري التحقق من صلاحيات المالك...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="glass-card rounded-3xl p-8 text-center space-y-4">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-400" />
          <h1 className="text-xl font-bold text-white">صفحة مخصصة لمالك المنصة فقط</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            سجّل الدخول بحساب المدير الخاص بك لعرض المتواجدين الآن وأعلى ذروة استخدام وإحصائيات المنصة المباشرة.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link to="/login" className="btn-primary text-sm">
              تسجيل الدخول
            </Link>
            <Link to="/" className="btn-secondary text-sm">
              الصفحة الرئيسية
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const effectivePeak = Math.max(data?.peak_online ?? 0, onlineNow);
  const effectiveTodayPeak = Math.max(data?.today_peak_online ?? 0, onlineNow);
  const hourlyList = data?.hourly_24h ?? [];
  const maxBarValue = Math.max(
    1,
    ...hourlyList.map((h) => Math.max(h.peak_online, h.visits))
  );

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <span>{isConnected ? 'بث مباشر متصل بـ Supabase Realtime' : 'جاري الاتصال بالبث المباشر...'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            الإحصائيات المباشرة والمتواجدون الآن
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/admin" className="btn-secondary text-sm">
            <ArrowRight className="h-4 w-4" />
            <span>لوحة الإدارة</span>
          </Link>
          <button
            type="button"
            onClick={loadAnalytics}
            disabled={loading}
            className="btn-primary text-sm"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Top Hero Live Cards */}
      <div className="grid gap-5 md:grid-cols-3">
        {/* 1. Online RIGHT NOW */}
        <div className="relative overflow-hidden rounded-3xl border border-emerald-400/35 bg-gradient-to-br from-emerald-950/50 via-[#0d1224] to-[#080a14] p-6 shadow-glow space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-emerald-200">المتواجدون الآن (مباشر)</span>
            <Activity className="h-5 w-5 text-emerald-400" />
          </div>
          <p className="text-5xl font-black text-white tracking-tight">{onlineNow}</p>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-xs text-slate-300">
            <div className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-purple-300" />
              <span>ويب: <strong className="text-white">{webOnline}</strong></span>
            </div>
            <div className="flex items-center gap-1.5">
              <Smartphone className="h-3.5 w-3.5 text-fuchsia-300" />
              <span>أندرويد: <strong className="text-white">{androidOnline}</strong></span>
            </div>
            <div>
              <span>مسجلون: <strong className="text-emerald-300">{usersOnline}</strong></span>
            </div>
            <div>
              <span>ضيوف: <strong className="text-amber-300">{guestsOnline}</strong></span>
            </div>
          </div>
        </div>

        {/* 2. All-Time Peak Concurrent Online */}
        <div className="relative overflow-hidden rounded-3xl border border-purple-400/35 bg-gradient-to-br from-purple-950/60 via-[#0d1224] to-[#080a14] p-6 shadow-glow space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-purple-200">أعلى عدد متواجدين (الذروة التاريخية)</span>
            <TrendingUp className="h-5 w-5 text-purple-400" />
          </div>
          <p className="text-5xl font-black text-purple-200 tracking-tight">{effectivePeak}</p>
          <div className="pt-2 border-t border-white/10 text-xs text-slate-400 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-purple-300 shrink-0" />
            <span>
              {data?.peak_online_at
                ? `سُجّلت في: ${formatArabicDate(data.peak_online_at)}`
                : 'تُحدّث تلقائياً فور وصول ذروة جديدة'}
            </span>
          </div>
        </div>

        {/* 3. Today's Peak & Total Visits */}
        <div className="relative overflow-hidden rounded-3xl border border-fuchsia-400/30 bg-gradient-to-br from-fuchsia-950/40 via-[#0d1224] to-[#080a14] p-6 shadow-glass space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-fuchsia-200">أعلى تواجد اليوم</span>
            <Award className="h-5 w-5 text-fuchsia-400" />
          </div>
          <p className="text-5xl font-black text-fuchsia-200 tracking-tight">{effectiveTodayPeak}</p>
          <div className="pt-2 border-t border-white/10 text-xs text-slate-300 flex items-center justify-between">
            <span>إجمالي الزيارات الكلي:</span>
            <strong className="text-white text-sm">{data?.total_visits ?? 0}</strong>
          </div>
        </div>
      </div>

      {/* Secondary Usage KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>إجمالي المستخدمين المسجلين</span>
            <Users className="h-4 w-4 text-purple-400" />
          </div>
          <p className="text-3xl font-black text-white">{data?.total_users ?? 0}</p>
        </div>

        <div className="glass-card rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>رسائل أُنشئت (آخر 24 ساعة)</span>
            <Mail className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-black text-emerald-300">{data?.letters_24h ?? 0}</p>
        </div>

        <div className="glass-card rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>عمليات فتح ناجحة (آخر 24 ساعة)</span>
            <Eye className="h-4 w-4 text-fuchsia-400" />
          </div>
          <p className="text-3xl font-black text-fuchsia-300">{data?.opens_24h ?? 0}</p>
        </div>

        <div className="glass-card rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>أكثر ساعة استخداماً</span>
            <BarChart3 className="h-4 w-4 text-amber-400" />
          </div>
          {data?.busiest_hour ? (
            <div>
              <p className="text-lg font-black text-amber-300">
                {formatArabicDate(data.busiest_hour.hour_bucket)}
              </p>
              <p className="text-xs text-slate-400">
                ذروة {data.busiest_hour.peak_online} متواجد • {data.busiest_hour.visits} زيارة
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-400">جاري التجميع...</p>
          )}
        </div>
      </div>

      {/* 24-Hour Usage Chart */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">نشاط الاستخدام خلال آخر 24 ساعة</h2>
            <p className="text-xs text-slate-400">
              يوضح أعلى عدد متواجدين وعدد الزيارات في كل ساعة
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-purple-300">
              <span className="h-2.5 w-2.5 rounded-sm bg-purple-500" />
              ذروة المتواجدين
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/80" />
              الزيارات
            </span>
          </div>
        </div>

        {hourlyList.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-8">
            سيظهر الرسم البياني تلقائياً مع تسجيل نشاط الساعات.
          </p>
        ) : (
          <div className="flex items-end gap-2 sm:gap-3 h-48 overflow-x-auto pt-4 pb-2">
            {hourlyList.map((point) => {
              const peakH = Math.max(8, Math.round((point.peak_online / maxBarValue) * 100));
              const visitsH = Math.max(8, Math.round((point.visits / maxBarValue) * 100));
              return (
                <div
                  key={point.hour_bucket}
                  className="flex-1 min-w-[44px] flex flex-col items-center gap-2 h-full justify-end"
                >
                  <div className="flex items-end gap-1 h-36 w-full justify-center">
                    <div
                      title={`ذروة المتواجدين: ${point.peak_online}`}
                      className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-purple-700 to-fuchsia-400 transition-all"
                      style={{ height: `${peakH}%` }}
                    />
                    <div
                      title={`الزيارات: ${point.visits}`}
                      className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-emerald-700 to-emerald-400 transition-all"
                      style={{ height: `${visitsH}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">
                    {formatHourOnly(point.hour_bucket)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Top Active Users Leaderboard */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white">أكثر المستخدمين استخداماً للمنصة</h2>
          <p className="text-xs text-slate-400">
            ترتيب الحسابات الأكثر إنشاءً للرسائل (إحصائيات عددية فقط دون أي وصول لمحتوى الرسائل)
          </p>
        </div>

        {!data?.top_users || data.top_users.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">
            لا توجد رسائل مرتبطة بحسابات مسجلة بعد (رسائل الضيوف تُحسب في الإجمالي العام).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-purple-500/20 text-xs text-slate-400">
                <tr>
                  <th className="py-3 px-3">#</th>
                  <th className="py-3 px-3">الاسم</th>
                  <th className="py-3 px-3">البريد</th>
                  <th className="py-3 px-3">عدد الرسائل</th>
                  <th className="py-3 px-3">إجمالي المشاهدات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-500/10">
                {data.top_users.map((u, idx) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-3 font-bold text-purple-300">{idx + 1}</td>
                    <td className="py-3 px-3 font-semibold text-white">{u.display_name || '—'}</td>
                    <td className="py-3 px-3 text-xs font-mono text-slate-300" dir="ltr">
                      {u.email}
                    </td>
                    <td className="py-3 px-3 font-bold text-emerald-300">{u.letters_count}</td>
                    <td className="py-3 px-3 text-purple-200">{u.total_views_received}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
