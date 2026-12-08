/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        arabic: ['Cairo', 'IBM Plex Sans Arabic', 'Tajawal', 'system-ui', 'sans-serif'],
        serifArabic: ['Amiri', 'Cairo', 'serif'],
      },
      colors: {
        obsidian: '#06070d',
        midnight: '#0c1021',
        royal: '#141933',
        violetGlow: '#7c3aed',
        orchid: '#a855f7',
        plum: '#c084fc',
      },
      boxShadow: {
        glow: '0 0 40px -10px rgba(139, 92, 246, 0.45)',
        glass: '0 8px 32px 0 rgba(0, 0, 0, 0.45)',
      },
      animation: {
        'float-slow': 'float 6s ease-in-out infinite',
        'fade-in-up': 'fadeInUp 0.6s ease-out forwards',
        'paper-rise': 'paperRise 0.9s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'flap-open': 'flapOpen 0.7s cubic-bezier(0.4, 0, 0.2, 1) forwards',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        paperRise: {
          '0%': { opacity: '0', transform: 'translateY(60px) scale(0.96)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        flapOpen: {
          '0%': { transform: 'rotateX(0deg)' },
          '100%': { transform: 'rotateX(180deg)' },
        },
      },
    },
  },
  plugins: [],
};
