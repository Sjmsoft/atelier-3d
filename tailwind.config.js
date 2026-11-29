/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        alabaster: '#FAF9F6',
        charcoal: '#121212',
        obsidian: '#1C1C1E',
        champagne: '#C5A059',
        'champagne-light': '#E5C98B',
        'champagne-dark': '#9A7835',
        taupe: '#8E8A83',
        parchment: '#F2EFE9',
      },
      fontFamily: {
        serif: ['Georgia', 'serif'],
        sans: ['System', 'sans-serif'],
        mono: ['Courier', 'monospace'],
      },
    },
  },
  plugins: [],
};
