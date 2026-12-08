import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Mail,
  Inbox,
  MessageSquareReply,
  CheckCircle2,
  Clock,
  Ban,
  Settings,
  Copy,
  Share2,
  Trash2,
  Eye,
  PenLine,
  KeyRound,
  Bell,
  Check,
  Search,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  deleteLetter,
  fetchMyLetters,
  fetchMyReceivedLetters,
  fetchMyReplies,
  lookupGuestLetterByRecoveryCode,
  revokeLetter,
} from '@/lib/lettersApi';
import { buildLetterUrl, copyToClipboard, nativeShareText } from '@/lib/share';
import { formatArabicDate, getStatusLabel } from '@/lib/constants';
import { requestNotificationPermission } from '@/lib/nativeBridge';
import type { LetterRecord, ReceivedLetterSummary, ReplyLinkSummary } from '@/types';

type DashboardTab =
  | 'overview'
  | 'my_letters'
  | 'received'
  | 'replies'
  | 'active'
  | 'expired'
  | 'revoked'
  | 'settings';

export function DashboardPage() {
  const { user, profile, updateDisplayName, updatePassword } = useAuth();
  const [tab, setTab] = useState<DashboardTab>('overview');
  const [letters, setLetters] = useState<LetterRecord[]>([]);
  const [received, setReceived] = useState<ReceivedLetterSummary[]>([]);
  const [replies, setReplies] = useState<ReplyLinkSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusModalLetter, setStatusModalLetter] = useState<LetterRecord | null>(null);

  // Guest recovery lookup
  const [guestCode, setGuestCode] = useState('');
  const [guestResult, setGuestResult] = useState<Pick<
    LetterRecord,
    'id' | 'slug' | 'title' | 'status' | 'current_views' | 'max_views' | 'expires_at' | 'created_at'
  > | null>(null);
  const [guestMsg, setGuestMsg] = useState('');

  // Account settings state
  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [newPass, setNewPass] = useState('');
  const [settingsMsg, setSettingsMsg] = useState('');

  useEffect(() => {
    if (profile?.display_name) setDisplayName(profile.display_name);
  }, [profile]);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [l, rec, rep] = await Promise.all([
        fetchMyLetters(user.id),
        fetchMyReceivedLetters(),
        fetchMyReplies(),
      ]);
      setLetters(l);
      setReceived(rec);
      setReplies(rep);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCopyLink = async (id: string, slug: string) => {
    const ok = await copyToClipboard(buildLetterUrl(slug));
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleShare = async (title: string, slug: string) => {
    const url = buildLetterUrl(slug);
    const shared = await nativeShareText(title, `رسالة سرية عبر LAST SEEN: ${title}\n${url}`, url);
    if (!shared) {
      await copyToClipboard(url);
    }
  };

  const handleRevoke = async (letterId: string, recoveryCode?: string) => {
    if (!window.confirm('هل أنت متأكد من إلغاء هذه الرسالة؟ لن يتمكن أحد من فتحها بعد الآن.')) {
      return;
    }
    const ok = await revokeLetter(letterId, recoveryCode);
    if (ok) {
      if (recoveryCode && guestResult) {
        setGuestResult({ ...guestResult, status: 'revoked' });
      } else {
        await loadAll();
      }
    }
  };

  const handleDelete = async (letterId: string, recoveryCode?: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذه الرسالة نهائياً؟')) {
      return;
    }
    const ok = await deleteLetter(letterId, recoveryCode);
    if (ok) {
      if (recoveryCode) {
        setGuestResult(null);
        setGuestMsg('تم حذف رسالة الضيف نهائياً.');
      } else {
        await loadAll();
      }
    }
  };

  const handleGuestLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuestMsg('');
    setGuestResult(null);
    try {
      const res = await lookupGuestLetterByRecoveryCode(guestCode);
      if (!res.found || !res.letter) {
        setGuestMsg('لم يتم العثور على رسالة ضيف مطابقة لهذا الرمز.');
        return;
      }
      setGuestResult(res.letter);
    } catch (err) {
      setGuestMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء البحث.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsMsg('');
    try {
      await updateDisplayName(displayName);
      if (newPass.trim()) {
        if (newPass.length < 8) {
          setSettingsMsg('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.');
          return;
        }
        await updatePassword(newPass);
        setNewPass('');
      }
      setSettingsMsg('تم حفظ إعدادات الحساب بنجاح.');
    } catch (err) {
      setSettingsMsg(err instanceof Error ? err.message : 'تعذر حفظ التغييرات.');
    }
  };

  // Guest-only view if not logged in
  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-6">
        <div className="glass-card rounded-3xl p-7 sm:p-9 space-y-6">
          <div className="space-y-2 text-center">
            <KeyRound className="mx-auto h-10 w-10 text-purple-300" />
            <h1 className="text-2xl font-extrabold text-white">إدارة رسالة ضيف برمز الاستعادة</h1>
            <p className="text-sm text-slate-400">
              أدخل رمز الاستعادة الذي حصلت عليه عند إنشاء رسالتك كضيف، أو{' '}
              <Link to="/login" className="text-purple-300 underline">
                سجّل الدخول
              </Link>{' '}
              للوصول إلى لوحة التحكم الكاملة.
            </p>
          </div>

          <form onSubmit={handleGuestLookup} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              required
              value={guestCode}
              onChange={(e) => setGuestCode(e.target.value)}
              placeholder="LS-XXXX-XXXX-XXXX"
              dir="ltr"
              className="glass-input font-mono text-center"
            />
            <button type="submit" className="btn-primary shrink-0">
              <Search className="h-4 w-4" />
              <span>بحث</span>
            </button>
          </form>

          {guestMsg && <p className="text-center text-sm text-amber-300">{guestMsg}</p>}

          {guestResult && (
            <div className="rounded-2xl border border-purple-500/25 bg-white/[0.03] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-white">{guestResult.title}</h2>
                <span
                  className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                    getStatusLabel(guestResult.status).colorClass
                  }`}
                >
                  {getStatusLabel(guestResult.status).label}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-300">
                <div>تاريخ الإنشاء: {formatArabicDate(guestResult.created_at)}</div>
                <div>
                  المشاهدات: {guestResult.current_views} / {guestResult.max_views ?? '∞'}
                </div>
                <div>الانتهاء: {formatArabicDate(guestResult.expires_at)}</div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleCopyLink(guestResult.id, guestResult.slug)}
                  className="btn-secondary !py-2 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>نسخ الرابط</span>
                </button>
                {guestResult.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => handleRevoke(guestResult.id, guestCode)}
                    className="btn-danger !py-2 text-xs"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    <span>إلغاء الرسالة</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(guestResult.id, guestCode)}
                  className="btn-danger !py-2 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف نهائي</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const activeLetters = letters.filter((l) => l.status === 'active');
  const expiredLetters = letters.filter((l) => l.status === 'expired' || l.status === 'exhausted');
  const revokedLetters = letters.filter((l) => l.status === 'revoked');

  const navItems: { id: DashboardTab; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
    { id: 'my_letters', label: 'رسائلي', icon: Mail, count: letters.length },
    { id: 'received', label: 'الرسائل المستلمة', icon: Inbox, count: received.length },
    { id: 'replies', label: 'الردود', icon: MessageSquareReply, count: replies.length },
    { id: 'active', label: 'الرسائل النشطة', icon: CheckCircle2, count: activeLetters.length },
    { id: 'expired', label: 'الرسائل المنتهية', icon: Clock, count: expiredLetters.length },
    { id: 'revoked', label: 'الرسائل الملغاة', icon: Ban, count: revokedLetters.length },
    { id: 'settings', label: 'إعدادات الحساب', icon: Settings },
  ];

  const renderLetterCards = (items: LetterRecord[]) => {
    if (loading) {
      return <p className="text-center text-sm text-slate-400 py-10">جاري تحميل الرسائل...</p>;
    }
    if (items.length === 0) {
      return (
        <div className="glass-card rounded-2xl p-10 text-center space-y-3">
          <p className="text-slate-400 text-sm">لا توجد رسائل في هذا القسم حالياً.</p>
          <Link to="/compose" className="btn-primary text-sm">
            <PenLine className="h-4 w-4" />
            <span>إنشاء رسالة سرية جديدة</span>
          </Link>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {items.map((letter) => {
          const st = getStatusLabel(letter.status);
          const remaining =
            letter.max_views !== null
              ? Math.max(0, letter.max_views - letter.current_views)
              : null;

          return (
            <div
              key={letter.id}
              className="glass-card rounded-2xl p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-white">{letter.title}</h3>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.colorClass}`}>
                    {st.label}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span>تاريخ الإنشاء: {formatArabicDate(letter.created_at)}</span>
                  <span>المشاهدات: {letter.current_views}</span>
                  <span>المتبقية: {remaining === null ? 'غير محدود' : remaining}</span>
                  <span>الانتهاء: {formatArabicDate(letter.expires_at)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyLink(letter.id, letter.slug)}
                  className="btn-secondary !px-3 !py-2 text-xs"
                >
                  {copiedId === letter.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedId === letter.id ? 'نُسخ' : 'نسخ الرابط'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleShare(letter.title, letter.slug)}
                  className="btn-secondary !px-3 !py-2 text-xs"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>مشاركة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusModalLetter(letter)}
                  className="btn-secondary !px-3 !py-2 text-xs"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>الحالة</span>
                </button>
                {letter.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => handleRevoke(letter.id)}
                    className="btn-danger !px-3 !py-2 text-xs"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    <span>إلغاء</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(letter.id)}
                  className="btn-danger !px-3 !py-2 text-xs"
                  aria-label="حذف الرسالة"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 glass-card rounded-3xl p-4 space-y-1.5">
          <div className="px-3 py-3 border-b border-purple-500/15 mb-2">
            <p className="text-sm font-bold text-white truncate">
              {profile?.display_name || 'مستخدم LAST SEEN'}
            </p>
            <p className="text-xs text-slate-400 truncate" dir="ltr">
              {user.email}
            </p>
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-purple-600/30 text-white border border-purple-400/40'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-purple-300" />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-purple-200">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-9 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-extrabold text-white">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <Link to="/compose" className="btn-primary text-sm">
              <PenLine className="h-4 w-4" />
              <span>إنشاء رسالة سرية</span>
            </Link>
          </div>

          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="glass-card rounded-2xl p-5">
                  <span className="text-xs text-slate-400">إجمالي رسائلي</span>
                  <p className="mt-2 text-3xl font-black text-white">{letters.length}</p>
                </div>
                <div className="glass-card rounded-2xl p-5">
                  <span className="text-xs text-slate-400">النشطة حالياً</span>
                  <p className="mt-2 text-3xl font-black text-emerald-300">{activeLetters.length}</p>
                </div>
                <div className="glass-card rounded-2xl p-5">
                  <span className="text-xs text-slate-400">الرسائل المستلمة</span>
                  <p className="mt-2 text-3xl font-black text-purple-300">{received.length}</p>
                </div>
                <div className="glass-card rounded-2xl p-5">
                  <span className="text-xs text-slate-400">الردود المرتبطة</span>
                  <p className="mt-2 text-3xl font-black text-fuchsia-300">{replies.length}</p>
                </div>
              </div>
              <div className="space-y-3">
                <h2 className="text-base font-bold text-slate-200">أحدث رسائلك</h2>
                {renderLetterCards(letters.slice(0, 5))}
              </div>
            </div>
          )}

          {tab === 'my_letters' && renderLetterCards(letters)}
          {tab === 'active' && renderLetterCards(activeLetters)}
          {tab === 'expired' && renderLetterCards(expiredLetters)}
          {tab === 'revoked' && renderLetterCards(revokedLetters)}

          {tab === 'received' && (
            <div className="space-y-3">
              {received.length === 0 ? (
                <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
                  لم تفتح أي رسائل سرية أثناء تسجيل دخولك بعد.
                </div>
              ) : (
                received.map((item) => (
                  <div
                    key={item.id}
                    className="glass-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-white">{item.title}</h3>
                      <p className="text-xs text-slate-400">
                        المرسل: {item.sender_name || 'مجهول'} • آخر فتح:{' '}
                        {formatArabicDate(item.last_opened_at)}
                      </p>
                    </div>
                    <Link to={`/letter/${item.slug}`} className="btn-secondary text-xs !py-2">
                      فتح الرابط
                    </Link>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'replies' && (
            <div className="space-y-3">
              {replies.length === 0 ? (
                <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
                  لا توجد ردود سرية مرتبطة برسائلك حتى الآن.
                </div>
              ) : (
                replies.map((rep) => (
                  <div
                    key={rep.reply_link_id}
                    className="glass-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-white">{rep.reply_title}</h3>
                      <p className="text-xs text-slate-400">
                        رد على: «{rep.original_title}» • {formatArabicDate(rep.created_at)}
                      </p>
                    </div>
                    <Link to={`/letter/${rep.reply_slug}`} className="btn-primary text-xs !py-2">
                      فتح الرد السري
                    </Link>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'settings' && (
            <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6 max-w-xl">
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">الاسم الظاهر</label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="glass-input"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    تغيير كلمة المرور (اختياري)
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="اتركه فارغاً للإبقاء على كلمة المرور الحالية"
                    className="glass-input"
                  />
                </div>
                {settingsMsg && <p className="text-sm text-purple-200">{settingsMsg}</p>}
                <button type="submit" className="btn-primary text-sm">
                  حفظ التغييرات
                </button>
              </form>

              <div className="pt-5 border-t border-purple-500/15 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white">تفعيل الإشعارات</h3>
                  <p className="text-xs text-slate-400">
                    تلقي تنبيهات محلية عند إنشاء الرسائل (بموافقتك فقط)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const granted = await requestNotificationPermission();
                    setSettingsMsg(
                      granted ? 'تم تفعيل الإشعارات بنجاح.' : 'تم رفض إذن الإشعارات.'
                    );
                  }}
                  className="btn-secondary text-xs"
                >
                  <Bell className="h-4 w-4" />
                  <span>طلب الإذن</span>
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Status Details Modal */}
      {statusModalLetter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="glass-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">تفاصيل حالة الرسالة</h3>
            <div className="space-y-2 text-sm text-slate-300">
              <p>الاسم: <strong className="text-white">{statusModalLetter.title}</strong></p>
              <p>الحالة: {getStatusLabel(statusModalLetter.status).label}</p>
              <p>
                المشاهدات: {statusModalLetter.current_views} من{' '}
                {statusModalLetter.max_views ?? 'غير محدود'}
              </p>
              <p>تاريخ الإنشاء: {formatArabicDate(statusModalLetter.created_at)}</p>
              <p>تاريخ الانتهاء: {formatArabicDate(statusModalLetter.expires_at)}</p>
              <p>السماح بالرد: {statusModalLetter.allow_reply ? 'نعم' : 'لا'}</p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStatusModalLetter(null)}
                className="btn-secondary text-xs"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
