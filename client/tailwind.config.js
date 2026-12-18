/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Fredoka"', '"Baloo 2"', '"Baloo Da 2"', 'ui-rounded', 'system-ui', 'sans-serif'],
        sans: ['"Nunito"', '"Inter"', '"Hind Siliguri"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        // semantic tokens (switch with .dark)
        bg: 'rgb(var(--bg) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        surface2: 'rgb(var(--surface2) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        // brand
        alta: { DEFAULT: '#FF5A5F', deep: '#D9383D', soft: '#FFE3E4' },
        haldi: { DEFAULT: '#FFC83D', deep: '#E0A100', soft: '#FFF1C7' },
        nil: { DEFAULT: '#14213D', deep: '#0C1428' },
        patra: { DEFAULT: '#1FB35A', deep: '#12843F', soft: '#D8F6E3' },
        navy: {
          DEFAULT: '#14213D',
          light: '#1E3158',
          dark: '#0C1428',
        },
        mango: {
          DEFAULT: '#FFC83D',
          hover: '#FFB703',
        },
        coral: {
          DEFAULT: '#FF5A5F',
          hover: '#E0484D',
        },
        mint: {
          DEFAULT: '#2EC4B6',
          soft: '#CBF3F0',
        },
        cream: {
          DEFAULT: '#FFFBF0',
          warm: '#FFF3D6',
        },
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(14px) scale(.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        floatUp: {
          '0%': { opacity: '0', transform: 'translateY(0) scale(.6)' },
          '15%': { opacity: '1', transform: 'translateY(-14px) scale(1.15)' },
          '100%': { opacity: '0', transform: 'translateY(-120px) scale(1)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        float: 'floatSlow 4s ease-in-out infinite',
        pop: 'popIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        slideUp: 'slideUp 0.24s ease-out forwards',
        rise: 'rise 0.32s cubic-bezier(0.22, 1, 0.36, 1) both',
        floatUp: 'floatUp 2.1s ease-out forwards',
      },
    },
  },
  plugins: [],
};
