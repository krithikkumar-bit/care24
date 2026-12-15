window.tailwind = window.tailwind || {};
window.tailwind.config = {
  theme: {
    extend: {
      colors: {
        pri: { DEFAULT: '#0A6E72', light: '#12A3A8', dark: '#074E51', '50': '#E8F6F6' },
        sec: { DEFAULT: '#E8734A', light: '#F09070', dark: '#C55A32' },
        acc: { DEFAULT: '#D4A017', light: '#EDBE3E' },
        crm: { DEFAULT: '#FAF6F0', dark: '#F3EDE3' },
        chr: '#151525'
      },
      fontFamily: {
        display: ['Playfair Display', 'serif'],
        body: ['Nunito', 'sans-serif']
      }
    }
  }
};
