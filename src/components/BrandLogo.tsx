import { Lock } from 'lucide-react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function BrandLogo({ size = 'md', showTagline = false }: BrandLogoProps) {
  const iconSizes = {
    sm: 'h-9 w-9 rounded-xl',
    md: 'h-11 w-11 rounded-2xl',
    lg: 'h-16 w-16 rounded-2xl',
  }[size];

  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-3xl',
  }[size];

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`${iconSizes} relative flex items-center justify-center bg-gradient-to-br from-violet-600 via-purple-700 to-indigo-950 border border-purple-400/40 shadow-glow`}
      >
        <Lock className={size === 'lg' ? 'h-7 w-7 text-purple-100' : 'h-5 w-5 text-purple-100'} />
        <span className="absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full bg-fuchsia-400 ring-2 ring-obsidian" />
      </div>
      <div className="flex flex-col text-right">
        <span
          className={`${textSizes} font-extrabold tracking-wider bg-gradient-to-l from-white via-purple-200 to-fuchsia-300 bg-clip-text text-transparent`}
          dir="ltr"
        >
          LAST SEEN
        </span>
        {showTagline && (
          <span className="text-xs text-purple-300/80">رسالتك سرّك، ورابطك مفتاحها</span>
        )}
      </div>
    </div>
  );
}
