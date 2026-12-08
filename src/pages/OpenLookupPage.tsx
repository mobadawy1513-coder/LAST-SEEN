import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MailOpen, Link2, ArrowLeft } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';

export function OpenLookupPage() {
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [error, setError] = useState('');

  const handleOpen = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = input.trim();
    if (!trimmed) {
      setError('يرجى إدخال رابط الرسالة أو رمزها.');
      return;
    }

    let slug = trimmed;
    const match = trimmed.match(/\/letter\/([A-Za-z0-9_-]+)/);
    if (match?.[1]) {
      slug = match[1];
    } else if (trimmed.includes('/')) {
      const parts = trimmed.split('/').filter(Boolean);
      slug = parts[parts.length - 1] || '';
    }

    if (!slug || slug.length < 4) {
      setError('لم نتمكن من استخراج رمز الرسالة من الرابط المُدخل.');
      return;
    }

    navigate(`/letter/${encodeURIComponent(slug)}`);
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <div className="glass-card rounded-3xl p-7 sm:p-10 space-y-6 text-center">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-white">فتح رسالة سرية</h1>
          <p className="text-sm text-slate-400">
            الصق رابط الرسالة السرية الذي وصلَك أو أدخل رمز الرسالة مباشرة
          </p>
        </div>

        <form onSubmit={handleOpen} className="space-y-4 text-right">
          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-sm text-rose-200">
              {error}
            </div>
          )}
          <div className="relative">
            <Link2 className="absolute right-3.5 top-3.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="https://.../letter/ABC123 أو ABC123"
              dir="ltr"
              className="glass-input pr-10 text-left font-mono text-sm"
            />
          </div>
          <button type="submit" className="btn-primary w-full">
            <MailOpen className="h-5 w-5" />
            <span>الانتقال إلى الظرف السري</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
