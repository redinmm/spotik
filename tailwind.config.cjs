/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        spotify: {
          green: '#1DB954',
          greenHover: '#1ed760',
          black: '#000000',
          base: '#121212',
          elevated: '#181818',
          highlight: '#282828',
          muted: '#b3b3b3',
          subtle: '#a7a7a7',
        }
      },
      fontFamily: {
        sans: ['Segoe UI', 'Inter', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
}
