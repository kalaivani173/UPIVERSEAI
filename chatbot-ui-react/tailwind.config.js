/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#FEF0E6',
          100: '#FDE0CC',
          200: '#FBBF99',
          300: '#F99F66',
          400: '#F57F33',
          500: '#E8762C',
          600: '#C4601A',
          700: '#9E4B10',
          800: '#78360A',
          900: '#522204',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
