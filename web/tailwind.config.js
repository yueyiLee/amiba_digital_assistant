import tailwindcssAnimate from 'tailwindcss-animate';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1677FF',
          light: '#13C2C2',
          dark: '#0958D9',
        },
        bg: {
          DEFAULT: '#F0F2F5',
          card: '#FFFFFF',
        },
        ink: {
          DEFAULT: '#1F2329',
          sub: '#5E5E5E',
        },
        success: '#52C41A',
        danger: '#FF4D4F',
        warning: '#FAAD14',
      },
      fontFamily: {
        sans: ['PingFang SC', 'Microsoft YaHei', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 12px rgba(0, 0, 0, 0.06)',
        'card-hover': '0 6px 20px rgba(22, 119, 255, 0.12)',
      },
    },
  },
  plugins: [tailwindcssAnimate],
};
