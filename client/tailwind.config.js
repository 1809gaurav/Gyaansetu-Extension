/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#F5F0DC',
        'cream-2': '#EDE6C9',
        sand: '#94875F',
        ink: '#173A2B',
        'ink-muted': '#4B5F54',
        'green-700': '#1F5A40',
        'green-800': '#1B4332',
        'green-300': '#9BD3AE',
        error: '#8F1D1D',
        focus: '#0F2E21'
      }
    }
  },
  plugins: []
};
