/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#05070A',
        bg: '#05070A',
        ink: '#F2F5F0',
        accent: {
          DEFAULT: '#C6FF3D',
          dim: '#9BCC2E',
          teal: '#2DE0C4',
        },
        gold: {
          DEFAULT: '#C9A84C',
          light: '#D4B76E',
          dark: '#A68A3A',
        },
        cream: '#F5F0E8',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        heading: ['var(--font-cormorant)', 'Georgia', 'serif'],
        body: ['var(--font-space-mono)', 'monospace'],
        display: ['var(--font-anton)', 'Impact', 'sans-serif'],
      },
      cursor: {
        gold: 'none',
      },
      animation: {
        'spin-slow': 'spin 8s linear infinite',
        'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
        'scroll-hint': 'scroll-hint 2.2s ease-in-out infinite',
        'pulse-dot': 'pulse-dot 2s ease-out infinite',
      },
      keyframes: {
        'scroll-hint': {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        'pulse-dot': {
          '0%': { boxShadow: '0 0 0 0 rgba(198, 255, 61, 0.6)' },
          '100%': { boxShadow: '0 0 0 10px rgba(198, 255, 61, 0)' },
        },
        'pulse-glow': {
          '0%, 100%': { boxShadow: '0 0 20px rgba(201, 168, 76, 0.4)' },
          '50%': { boxShadow: '0 0 40px rgba(201, 168, 76, 0.8)' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
      },
      boxShadow: {
        'gold-glow': '0 0 30px rgba(201, 168, 76, 0.5)',
        'accent-glow': '0 0 40px rgba(198, 255, 61, 0.35)',
        'gold-glow-lg': '0 0 50px rgba(201, 168, 76, 0.7)',
      },
    },
  },
  plugins: [],
};
