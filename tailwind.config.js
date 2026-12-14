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
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        body: ['var(--font-space-mono)', 'monospace'],
      },
      animation: {
        'scroll-hint': 'scroll-hint 2.2s ease-in-out infinite',
        'pulse-dot': 'pulse-dot 2s ease-out infinite',
        'hero-rise': 'hero-rise 0.9s cubic-bezier(0.16, 1, 0.3, 1) both',
        'hero-line': 'hero-line 1.1s cubic-bezier(0.16, 1, 0.3, 1) both',
        'hero-drift': 'hero-drift 14s ease-in-out infinite alternate',
        'tilt-wobble': 'tilt-wobble 2.6s ease-in-out infinite',
      },
      keyframes: {
        'hero-rise': {
          '0%': { opacity: '0', transform: 'translateY(28px)', filter: 'blur(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)', filter: 'blur(0)' },
        },
        'hero-line': {
          '0%': { transform: 'translateY(110%)' },
          '100%': { transform: 'translateY(0)' },
        },
        'hero-drift': {
          '0%': { transform: 'translate3d(-4%, -2%, 0) rotate(-3deg) scale(1)' },
          '100%': { transform: 'translate3d(4%, 3%, 0) rotate(3deg) scale(1.08)' },
        },
        'scroll-hint': {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        'tilt-wobble': {
          '0%, 100%': { transform: 'rotate(-14deg)' },
          '50%': { transform: 'rotate(14deg)' },
        },
        'pulse-dot': {
          '0%': { boxShadow: '0 0 0 0 rgba(198, 255, 61, 0.6)' },
          '100%': { boxShadow: '0 0 0 10px rgba(198, 255, 61, 0)' },
        },
      },
      boxShadow: {
        'accent-glow': '0 0 40px rgba(198, 255, 61, 0.35)',
      },
    },
  },
  plugins: [],
};
