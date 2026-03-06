/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./App.tsx",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'sans-serif'],
      },
      colors: {
        primary: '#8237eb',
        'primary-dark': '#5e1eb5',
        'bg-dark': '#181121',
        'surface-dark': '#231b2e',
      }
    }
  },
  plugins: [],
}
