/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'royal-blue': '#245BFF',
        'royal-blue-dark': '#163CCF',
        'royal-blue-light': '#5E8BFF',
        'royal-blue-bg': '#EAF0FF',
        'deep-navy': '#0B1220',
        surface: '#F8FAFC',
        'card-bg': '#FFFFFF',
        'text-primary': '#111827',
        'text-secondary': '#475569',
        'border-royal': '#DCE6FF',
        msajce: {
          dark: '#0B1220',
          royal: '#245BFF',
          light: '#5E8BFF',
          grey: '#F8FAFC',
          red: '#E53935',
        },
      },
      fontFamily: {
        outfit: ['Outfit', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
