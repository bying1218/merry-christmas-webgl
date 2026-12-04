/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx}', './public/index.html'],
  theme: {
    extend: {
      fontFamily: {
        cursive: ['"Great Vibes"', '"Dancing Script"', 'cursive'],
        sans: ['"Inter"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'],
      },
      colors: {
        christmas: {
          gold: '#f5c542',
          wine: '#7b1e2b',
          ice: '#a8d8ff',
        },
      },
      keyframes: {
        breathe: {
          '0%, 100%': { boxShadow: '0 0 18px 2px rgba(245,197,66,0.35)' },
          '50%': { boxShadow: '0 0 34px 8px rgba(245,197,66,0.75)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        spinSlow: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        floaty: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        breathe: 'breathe 3.2s ease-in-out infinite',
        marquee: 'marquee 8s linear infinite',
        'spin-slow': 'spinSlow 6s linear infinite',
        floaty: 'floaty 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
