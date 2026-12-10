import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert,
  Users,
  Mail,
  CheckCircle2,
  Clock,
  Flag,
  Activity,
  Lock,
  Ban,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchAbuseReports,
  fetchAdminStats,
  fetchAdminUsers,
  fetchSecurityEvents,
  toggleUserSuspension,
  updateAbuseReportStatus,
} from '@/lib/lettersApi';
import { formatArabicDate } from '@/lib/constants';
import type { AbuseReport, AdminDashboardStats, Profile, SecurityEvent } from '@/types';

type AdminTab = 'stats' | 'users' | 'reports' | 'security';

export function AdminPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<AdminTab>('stats');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [users, setUsers] = useState<Profile[]>([]);
  const [reports, setReports] = useState<AbuseReport[]>([]);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const [s, u, r, e] = await Promise.all([
        fetchAdminStats(),
        fetchAdminUsers(),
        fetchAbuseReports(),
        fetchSecurityEvents(),
      ]);
      setStats(s);
      setUsers(u);
      setReports(r);
      setEvents(e);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات الإدارة.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (authLoading) {
    return <div className="p-16 text-center text-sm text-slate-400">جاري التحقق من الصلاحيات...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="glass-card rounded-3xl p-8 text-center space-y-4">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-400" />
          <h1 className="text-xl font-bold text-white">صلاحية غير متوفرة</h1>
          <p className="text-sm text-slate-400">
            هذه اللوحة مخصصة لمديري النظام فقط. يمكنك ترقية حساب مدير مباشرة عبر قاعدة بيانات Supabase.
          </p>
        </div>
      </div>
    );
  }

  const handleToggleSuspend = async (target: Profile) => {
    await toggleUserSuspension(target.id, !target.is_suspended);
    await loadData();
  };

  const handleReportStatus = async (reportId: string, status: AbuseReport['status']) => {
    if (!user) return;
    await updateAbuseReportStatus(reportId, status, user.id);
    await loadData();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-fuchsia-300">
            <Lock className="h-3.5 w-3.5" />
            <span>إدارة بلا معرفة (Zero-Knowledge) — لا يمكن للإدارة قراءة محتوى أي رسالة</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">لوحة التحكم الإدارية</h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/analytics" className="btn-primary text-sm">
            <Activity className="h-4 w-4" />
            <span>المتواجدون الآن وذروة الاستخدام</span>
          </Link>
          <button type="button" onClick={loadData} disabled={loading} className="btn-secondary text-sm">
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'stats', label: 'الإحصائيات العامة', icon: Activity },
          { id: 'users', label: `إدارة الحسابات (${users.length})`, icon: Users },
          { id: 'reports', label: `بلاغات الإساءة (${reports.length})`, icon: Flag },
          { id: 'security', label: `الأحداث الأمنية (${events.length})`, icon: ShieldAlert },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as AdminTab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? 'bg-purple-600/35 text-white border border-purple-400/50'
                  : 'glass-card text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 text-purple-300" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Stats Tab */}
      {tab === 'stats' && stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'عدد المستخدمين', value: stats.total_users, icon: Users, color: 'text-white' },
            { label: 'إجمالي الرسائل', value: stats.total_letters, icon: Mail, color: 'text-purple-200' },
            { label: 'الرسائل النشطة', value: stats.active_letters, icon: CheckCircle2, color: 'text-emerald-300' },
            { label: 'الرسائل المنتهية', value: stats.expired_letters + stats.exhausted_letters, icon: Clock, color: 'text-amber-300' },
            { label: 'الرسائل الملغاة', value: stats.revoked_letters, icon: Ban, color: 'text-rose-300' },
            { label: 'رسائل الضيوف', value: stats.guest_letters, icon: Mail, color: 'text-slate-200' },
            { label: 'بلاغات مفتوحة', value: stats.open_abuse_reports, icon: Flag, color: 'text-rose-300' },
            { label: 'محاولات فاشلة (24 ساعة)', value: stats.failed_attempts_24h, icon: ShieldAlert, color: 'text-amber-300' },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="glass-card rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{card.label}</span>
                  <Icon className="h-4 w-4 text-purple-400" />
                </div>
                <p className={`text-3xl font-black ${card.color}`}>{card.value}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Users Tab */}
      {tab === 'users' && (
        <div className="glass-card rounded-2xl overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-purple-500/20 text-xs text-slate-400">
              <tr>
                <th className="p-4">الاسم</th>
                <th className="p-4">البريد</th>
                <th className="p-4">الصلاحية</th>
                <th className="p-4">الحالة</th>
                <th className="p-4">تاريخ التسجيل</th>
                <th className="p-4">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-500/10">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-semibold text-white">{u.display_name || '—'}</td>
                  <td className="p-4 text-slate-300 font-mono text-xs" dir="ltr">{u.email}</td>
                  <td className="p-4 text-xs text-purple-300">{u.role === 'admin' ? 'مدير' : 'مستخدم'}</td>
                  <td className="p-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs ${
                        u.is_suspended
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {u.is_suspended ? 'موقوف' : 'نشط'}
                    </span>
                  </td>
                  <td className="p-4 text-xs text-slate-400">{formatArabicDate(u.created_at)}</td>
                  <td className="p-4">
                    {u.id !== user?.id && (
                      <button
                        type="button"
                        onClick={() => handleToggleSuspend(u)}
                        className="btn-secondary !px-3 !py-1.5 text-xs"
                      >
                        {u.is_suspended ? 'إلغاء الإيقاف' : 'إيقاف الحساب'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Abuse Reports Tab */}
      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
              لا توجد بلاغات إساءة استخدام حالياً.
            </div>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="glass-card rounded-2xl p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{rep.reason}</span>
                    <span className="text-xs font-mono text-purple-300">/{rep.letter_slug}</span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">
                      {rep.status}
                    </span>
                  </div>
                  {rep.details && <p className="text-xs text-slate-400">{rep.details}</p>}
                  <p className="text-[11px] text-slate-500">{formatArabicDate(rep.created_at)}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleReportStatus(rep.id, 'resolved')}
                    className="btn-secondary !px-3 !py-1.5 text-xs"
                  >
                    تمت المعالجة
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReportStatus(rep.id, 'dismissed')}
                    className="btn-danger !px-3 !py-1.5 text-xs"
                  >
                    رفض
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Security Events Tab */}
      {tab === 'security' && (
        <div className="space-y-2.5">
          {events.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
              لا توجد أحداث أمنية مشبوهة مسجلة.
            </div>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className="glass-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      ev.severity === 'critical'
                        ? 'bg-rose-500/20 text-rose-300'
                        : ev.severity === 'warning'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    {ev.severity}
                  </span>
                  <span className="font-mono text-white">{ev.event_type}</span>
                  <span className="text-slate-400 font-mono">
                    {JSON.stringify(ev.metadata)}
                  </span>
                </div>
                <span className="text-slate-500">{formatArabicDate(ev.created_at)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
