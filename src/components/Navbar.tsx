import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  PenLine,
  MailOpen,
  LayoutDashboard,
  ShieldAlert,
  LogOut,
  LogIn,
  WifiOff,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import { usePresence } from '@/contexts/PresenceContext';
import { isSupabaseConfigured } from '@/lib/supabase';

interface NavbarProps {
  isOnline: boolean;
}

export function Navbar({ isOnline }: NavbarProps) {
  const { user, profile, isAdmin, signOut } = useAuth();
  const { onlineNow } = usePresence();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    setOpen(false);
    navigate('/');
  };

  const navLinkClass = (path: string) =>
    `flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
      location.pathname === path
        ? 'bg-purple-600/25 text-white border border-purple-400/40'
        : 'text-slate-300 hover:text-white hover:bg-white/5'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-purple-500/15 bg-obsidian/80 backdrop-blur-xl">
      {!isOnline && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-xs font-medium text-amber-200 flex items-center justify-center gap-2">
          <WifiOff className="h-4 w-4" />
          <span>لا يوجد اتصال بالإنترنت حالياً — يرجى التحقق من الشبكة لإرسال أو فتح الرسائل.</span>
        </div>
      )}

      {!isSupabaseConfigured && (
        <div className="bg-purple-900/40 border-b border-purple-400/30 px-4 py-2 text-center text-xs text-purple-100 flex items-center justify-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />
          <span>
            وضع المعاينة المحلي: أضف مفاتيح Supabase في ملف <code className="px-1 rounded bg-black/40" dir="ltr">.env</code> لتفعيل الحسابات وقاعدة البيانات السحابية.
          </span>
        </div>
      )}

      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" onClick={() => setOpen(false)}>
          <BrandLogo size="sm" />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1.5">
          <Link to="/compose" className={navLinkClass('/compose')}>
            <PenLine className="h-4 w-4" />
            <span>إنشاء رسالة</span>
          </Link>
          <Link to="/open" className={navLinkClass('/open')}>
            <MailOpen className="h-4 w-4" />
            <span>فتح رسالة</span>
          </Link>
          <Link to="/dashboard" className={navLinkClass('/dashboard')}>
            <LayoutDashboard className="h-4 w-4" />
            <span>{user ? 'لوحة التحكم' : 'إدارة رسالة ضيف'}</span>
          </Link>
          {isAdmin && (
            <>
              <Link to="/analytics" className={navLinkClass('/analytics')}>
                <Activity className="h-4 w-4 text-emerald-400" />
                <span>المتواجدون ({onlineNow})</span>
              </Link>
              <Link to="/admin" className={navLinkClass('/admin')}>
                <ShieldAlert className="h-4 w-4 text-fuchsia-400" />
                <span>الإدارة</span>
              </Link>
            </>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          {user ? (
            <>
              <span className="text-xs text-slate-400 max-w-[140px] truncate">
                {profile?.display_name || user.email}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-secondary !px-3.5 !py-2 text-xs"
              >
                <LogOut className="h-4 w-4" />
                <span>خروج</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary !px-4 !py-2 text-sm">
                <LogIn className="h-4 w-4" />
                <span>دخول</span>
              </Link>
              <Link to="/register" className="btn-primary !px-4 !py-2 text-sm">
                <span>إنشاء حساب</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label="القائمة"
          onClick={() => setOpen((v) => !v)}
          className="md:hidden rounded-xl border border-purple-500/25 bg-white/5 p-2 text-slate-200"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="md:hidden border-t border-purple-500/15 bg-midnight/95 backdrop-blur-xl px-4 py-4 space-y-2">
          <Link to="/compose" onClick={() => setOpen(false)} className={navLinkClass('/compose')}>
            <PenLine className="h-4 w-4" />
            <span>إنشاء رسالة سرية</span>
          </Link>
          <Link to="/open" onClick={() => setOpen(false)} className={navLinkClass('/open')}>
            <MailOpen className="h-4 w-4" />
            <span>فتح رسالة سرية</span>
          </Link>
          <Link to="/dashboard" onClick={() => setOpen(false)} className={navLinkClass('/dashboard')}>
            <LayoutDashboard className="h-4 w-4" />
            <span>{user ? 'لوحة التحكم' : 'إدارة رسالة ضيف'}</span>
          </Link>
          {isAdmin && (
            <>
              <Link to="/analytics" onClick={() => setOpen(false)} className={navLinkClass('/analytics')}>
                <Activity className="h-4 w-4 text-emerald-400" />
                <span>المتواجدون الآن ({onlineNow})</span>
              </Link>
              <Link to="/admin" onClick={() => setOpen(false)} className={navLinkClass('/admin')}>
                <ShieldAlert className="h-4 w-4 text-fuchsia-400" />
                <span>لوحة الإدارة</span>
              </Link>
            </>
          )}
          <div className="pt-3 border-t border-purple-500/15 flex flex-col gap-2">
            {user ? (
              <button type="button" onClick={handleLogout} className="btn-secondary w-full text-sm">
                <LogOut className="h-4 w-4" />
                <span>تسجيل الخروج ({profile?.display_name || user.email})</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" onClick={() => setOpen(false)} className="btn-secondary text-sm">
                  تسجيل الدخول
                </Link>
                <Link to="/register" onClick={() => setOpen(false)} className="btn-primary text-sm">
                  إنشاء حساب
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
