/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
          950: '#052e16',
        },
        earth: {
          50: '#fbf9f5',
          100: '#f4efe5',
          200: '#e7ddc9',
          300: '#d6c3a3',
          400: '#c0a279',
          500: '#a78556',
          600: '#8c6b43',
          700: '#6f5235',
          800: '#5a432e',
          900: '#493728',
        }
      }
    },
  },
  plugins: [],
}
