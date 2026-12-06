/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'gcg-burgundy': 'var(--gcg-burgundy)',
        'gcg-dark-burgundy': 'var(--gcg-dark-burgundy)',
        'gcg-ivory': 'var(--gcg-ivory)',
        'gcg-champagne': 'var(--gcg-champagne)',
        'gcg-charcoal': 'var(--gcg-charcoal)',
        'gcg-warm-gray': 'var(--gcg-warm-gray)',
        'gcg-border': 'var(--gcg-border)',
        'erp-plum': 'var(--erp-sidebar)',
        'erp-secondary-plum': 'var(--erp-brand)',
        'erp-bg': 'var(--erp-bg)',
        'erp-border': 'var(--erp-border)',
        'erp-text': 'var(--erp-text)',
        'erp-text-secondary': 'var(--erp-text-muted)',
        background: '#f7f9fc',
        surface: '#ffffff',
        'surface-dim': '#d8dadd',
        'surface-bright': '#f7f9fc',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f2f4f7',
        'surface-container': '#eceef1',
        'surface-container-high': '#e6e8eb',
        'surface-container-highest': '#e0e3e6',
        'on-surface': '#191c1e',
        'on-surface-variant': '#44474e',
        'inverse-surface': '#2d3133',
        'inverse-on-surface': '#eff1f4',
        outline: '#74777f',
        'outline-variant': '#c4c6cf',
        'surface-tint': '#485f83',
        primary: {
          DEFAULT: '#233b5d',
          dark: '#092546',
          light: '#355480',
          container: '#233b5d',
        },
        'on-primary': '#ffffff',
        'on-primary-container': '#8ea5cd',
        'inverse-primary': '#b0c8f1',
        secondary: {
          DEFAULT: '#64748b',
          container: '#d0e1fb',
          fixed: '#d3e4fe',
        },
        'on-secondary': '#ffffff',
        'on-secondary-container': '#54647a',
        'on-secondary-fixed': '#0b1c30',
        tertiary: {
          DEFAULT: '#147d75',
          dark: '#002a27',
          container: '#00423d',
          fixed: '#99f2e8',
        },
        'on-tertiary': '#ffffff',
        'on-tertiary-container': '#59b3aa',
        'on-tertiary-fixed': '#00201d',
        success: {
          DEFAULT: '#16834a',
          light: '#f0fdf4',
          border: '#bbf7d0',
          text: '#166534',
        },
        warning: {
          DEFAULT: '#d68b20',
          light: '#fef3c7',
          border: '#fde68a',
          text: '#92400e',
        },
        error: {
          DEFAULT: '#d64545',
          container: '#ffdad6',
        },
        'on-error': '#ffffff',
        'on-error-container': '#93000a',
      },
      fontFamily: {
        sans: ['"EB Garamond"', 'Garamond', '"Adobe Garamond Pro"', 'Georgia', 'serif'],
        serif: ['"EB Garamond"', 'Garamond', '"Adobe Garamond Pro"', 'Georgia', 'serif'],
        display: ['"EB Garamond"', 'Garamond', '"Adobe Garamond Pro"', 'Georgia', 'serif'],
      },
      fontSize: {
        xs: ['0.9375rem', { lineHeight: '1.4rem' }],     // 15px (screen-legible EB Garamond)
        sm: ['1.03125rem', { lineHeight: '1.5rem' }],    // 16.5px
        base: ['1.125rem', { lineHeight: '1.65rem' }],   // 18px
        lg: ['1.3125rem', { lineHeight: '1.8rem' }],     // 21px
        xl: ['1.5rem', { lineHeight: '2rem' }],          // 24px
        '2xl': ['1.75rem', { lineHeight: '2.2rem' }],    // 28px
        '3xl': ['2.125rem', { lineHeight: '2.5rem' }],   // 34px
      },
      borderRadius: {
        DEFAULT: '0.25rem',
        sm: '0.125rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
      },
      spacing: {
        'space-xs': '0.375rem',
        'space-sm': '0.75rem',
        'space-md': '1.25rem',
        'space-lg': '2rem',
        'space-xl': '3rem',
        gutter: '1.5rem',
        'gutter-mobile': '1rem',
        margin: '2rem',
        'margin-mobile': '1rem',
      },
      zIndex: {
        '60': '60',
        '70': '70',
        '80': '80',
        '90': '90',
        '100': '100',
      }
    },
  },
  plugins: [],
}
