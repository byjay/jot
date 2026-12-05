/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    './App.tsx',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          'Apple SD Gothic Neo',
          'Malgun Gothic',
          'system-ui',
          'sans-serif',
        ],
      },
      colors: {
        canvas: '#F2F4F6',
        surface: '#FFFFFF',
        ink: '#191F28',
        sub: '#4E5968',
        muted: '#8B95A1',
        line: '#E5E8EB',
        primary: '#3182F6',
        'primary-strong': '#1B64DA',
        'primary-soft': '#E8F3FF',
        woori: '#0067AC',
        positive: '#12B76A',
        negative: '#F04452',
        gold: '#F5A623',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.06)',
        float: '0 16px 48px rgba(15,23,42,0.16)',
        inset: 'inset 0 1px 2px rgba(15,23,42,0.04)',
      },
      borderRadius: {
        card: '22px',
        panel: '28px',
      },
      keyframes: {
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        'slide-up': { '0%': { transform: 'translateY(16px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        'sheet-up': { '0%': { transform: 'translateY(100%)' }, '100%': { transform: 'translateY(0)' } },
        'pop': { '0%': { transform: 'scale(0.96)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
      },
      animation: {
        'fade-in': 'fade-in 160ms ease-out',
        'slide-up': 'slide-up 220ms cubic-bezier(0.22,0.61,0.36,1)',
        'sheet-up': 'sheet-up 260ms cubic-bezier(0.22,0.61,0.36,1)',
        'pop': 'pop 180ms ease-out',
      },
    },
  },
  plugins: [],
};
