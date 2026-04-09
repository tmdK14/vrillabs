/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./pages/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg:          '#0a0a0f',
        surface:     '#111118',
        border:      '#1e1e2a',
        'border-dk': '#2a2a3a',
        text:        '#ffffff',
        muted:       '#7a7a8a',
        faint:       '#4a4a5a',
        accent:      '#8b7aff',
        glow:        'rgba(139, 122, 255, 0.12)',
        'tag-bg':    '#16161f',
      },
      fontFamily: {
        sans:    ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono:    ['Space Mono', 'Courier New', 'monospace'],
        display: ['Bebas Neue', 'Impact', 'sans-serif'],
      },
      borderRadius: {
        sm: '4px',
      },
    },
  },
  plugins: [],
};
