import { Lock, MailOpen } from 'lucide-react';

interface AnimatedEnvelopeProps {
  title?: string;
  isOpening: boolean;
}

export function AnimatedEnvelope({ title, isOpening }: AnimatedEnvelopeProps) {
  return (
    <div className="envelope-perspective mx-auto w-full max-w-md py-4">
      <div className="relative mx-auto h-56 w-full rounded-2xl border border-purple-400/35 bg-gradient-to-br from-[#141833] via-[#1c163a] to-[#0c0f22] shadow-glow overflow-hidden">
        {/* Inner paper peeking out as flap opens */}
        <div
          className={`absolute inset-x-5 bottom-4 h-40 rounded-xl bg-gradient-to-b from-purple-100 to-slate-200 border border-purple-200 shadow-lg transition-transform duration-700 flex flex-col items-center justify-center px-4 text-center ${
            isOpening ? '-translate-y-16 opacity-100' : 'translate-y-12 opacity-60'
          }`}
        >
          <span className="text-xs font-semibold text-purple-900/70">LAST SEEN</span>
          <p className="mt-1 text-sm font-bold text-slate-900 line-clamp-1">
            {title || 'رسالة سرية مغلقة'}
          </p>
        </div>

        {/* Envelope bottom pocket */}
        <div
          className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0b0e1f] via-[#131731] to-[#1a1c3b]/95 border-t border-purple-400/20"
          style={{
            clipPath: 'polygon(0 0, 50% 42%, 100% 0, 100% 100%, 0 100%)',
          }}
        />

        {/* Top Flap */}
        <div
          className={`envelope-flap absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#231d47] to-[#171635] border-b border-purple-400/30 shadow-md ${
            isOpening ? 'opened' : ''
          }`}
          style={{
            clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
          }}
        />

        {/* Wax Seal Emblem */}
        <div
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 via-purple-600 to-indigo-800 border-2 border-purple-200/60 shadow-glow transition-all duration-500 ${
            isOpening ? 'scale-0 opacity-0' : 'scale-100 opacity-100'
          }`}
        >
          {isOpening ? (
            <MailOpen className="h-7 w-7 text-white" />
          ) : (
            <Lock className="h-7 w-7 text-white" />
          )}
        </div>
      </div>
    </div>
  );
}
