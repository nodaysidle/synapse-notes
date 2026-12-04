/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Legacy-facing aliases, now backed by MD3 system tokens
        'base': 'rgb(var(--md-sys-color-surface-container-low-rgb) / <alpha-value>)',
        'base-dark': 'rgb(var(--md-sys-color-surface-dim-rgb) / <alpha-value>)',
        'accent': {
          DEFAULT: 'rgb(var(--md-sys-color-primary-rgb) / <alpha-value>)',
          light: 'rgb(var(--md-sys-color-on-primary-container-rgb) / <alpha-value>)',
          dark: 'rgb(var(--md-ref-palette-primary-40-rgb) / <alpha-value>)',
        },
        'accent-secondary': {
          DEFAULT: 'rgb(var(--md-sys-color-on-surface-rgb) / <alpha-value>)',
          light: 'rgb(var(--md-ref-palette-neutral-100-rgb) / <alpha-value>)',
          dark: 'rgb(var(--md-ref-palette-neutral-80-rgb) / <alpha-value>)',
        },
        // Material 3 color roles — consume via classes like text-md3-on-surface-variant
        'md3': {
          'primary': 'rgb(var(--md-sys-color-primary-rgb) / <alpha-value>)',
          'on-primary': 'rgb(var(--md-sys-color-on-primary-rgb) / <alpha-value>)',
          'primary-container': 'rgb(var(--md-sys-color-primary-container-rgb) / <alpha-value>)',
          'on-primary-container': 'rgb(var(--md-sys-color-on-primary-container-rgb) / <alpha-value>)',
          'secondary': 'rgb(var(--md-sys-color-secondary-rgb) / <alpha-value>)',
          'on-secondary': 'rgb(var(--md-sys-color-on-secondary-rgb) / <alpha-value>)',
          'secondary-container': 'rgb(var(--md-sys-color-secondary-container-rgb) / <alpha-value>)',
          'on-secondary-container': 'rgb(var(--md-sys-color-on-secondary-container-rgb) / <alpha-value>)',
          'surface': 'rgb(var(--md-sys-color-surface-rgb) / <alpha-value>)',
          'surface-dim': 'rgb(var(--md-sys-color-surface-dim-rgb) / <alpha-value>)',
          'surface-container-lowest': 'rgb(var(--md-sys-color-surface-container-lowest-rgb) / <alpha-value>)',
          'surface-container-low': 'rgb(var(--md-sys-color-surface-container-low-rgb) / <alpha-value>)',
          'surface-container': 'rgb(var(--md-sys-color-surface-container-rgb) / <alpha-value>)',
          'surface-container-high': 'rgb(var(--md-sys-color-surface-container-high-rgb) / <alpha-value>)',
          'surface-container-highest': 'rgb(var(--md-sys-color-surface-container-highest-rgb) / <alpha-value>)',
          'on-surface': 'rgb(var(--md-sys-color-on-surface-rgb) / <alpha-value>)',
          'on-surface-variant': 'rgb(var(--md-sys-color-on-surface-variant-rgb) / <alpha-value>)',
          'on-surface-variant-high': 'rgb(var(--md-sys-color-on-surface-variant-high-rgb) / <alpha-value>)',
          'outline': 'rgb(var(--md-sys-color-outline-rgb) / <alpha-value>)',
          'outline-variant': 'rgb(var(--md-sys-color-outline-variant-rgb) / <alpha-value>)',
          'error': 'rgb(var(--md-sys-color-error-rgb) / <alpha-value>)',
          'on-error': 'rgb(var(--md-sys-color-on-error-rgb) / <alpha-value>)',
          'error-container': 'rgb(var(--md-sys-color-error-container-rgb) / <alpha-value>)',
          'on-error-container': 'rgb(var(--md-sys-color-on-error-container-rgb) / <alpha-value>)',
          'scrim': 'rgb(var(--md-sys-color-scrim-rgb) / <alpha-value>)',
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'aurora': 'linear-gradient(135deg, rgb(var(--md-sys-color-primary-rgb) / 0.08) 0%, rgb(var(--md-sys-color-primary-rgb) / 0.04) 50%, rgb(var(--md-ref-palette-neutral-variant-rgb) / 0.03) 100%)',
      },
      backdropBlur: {
        'glass': '20px',
      },
      borderRadius: {
        // MD3 shape scale
        'md3-none': 'var(--md-sys-shape-corner-none)',
        'md3-xs': 'var(--md-sys-shape-corner-xs)',
        'md3-sm': 'var(--md-sys-shape-corner-sm)',
        'md3-md': 'var(--md-sys-shape-corner-md)',
        'md3-lg': 'var(--md-sys-shape-corner-lg)',
        'md3-xl': 'var(--md-sys-shape-corner-xl)',
        'md3-2xl': 'var(--md-sys-shape-corner-xxl)',
        'md3-full': 'var(--md-sys-shape-corner-full)',
      },
      boxShadow: {
        'glass': '0 8px 32px rgb(var(--md-sys-color-scrim-rgb) / 0.3)',
        'glow': '0 0 20px rgb(var(--md-sys-color-primary-rgb) / 0.16)',
        'glow-lg': '0 0 40px rgb(var(--md-sys-color-primary-rgb) / 0.22)',
        // MD3 elevation levels
        'elevation-0': 'var(--md-sys-elevation-0)',
        'elevation-1': 'var(--md-sys-elevation-1)',
        'elevation-2': 'var(--md-sys-elevation-2)',
        'elevation-3': 'var(--md-sys-elevation-3)',
        'elevation-4': 'var(--md-sys-elevation-4)',
        'elevation-5': 'var(--md-sys-elevation-5)',
      },
      fontFamily: {
        'md3-brand': ['var(--md-ref-typeface-brand)'],
        'md3-plain': ['var(--md-ref-typeface-plain)'],
      },
      fontSize: {
        // MD3 type scale
        'display-large': ['3.5625rem', { lineHeight: '4rem', letterSpacing: '-0.0156rem', fontWeight: '400' }],
        'display-medium': ['2.8125rem', { lineHeight: '3.25rem', letterSpacing: '0rem', fontWeight: '400' }],
        'display-small': ['2.25rem', { lineHeight: '2.75rem', letterSpacing: '0rem', fontWeight: '400' }],
        'headline-large': ['2rem', { lineHeight: '2.5rem', letterSpacing: '0rem', fontWeight: '400' }],
        'headline-medium': ['1.75rem', { lineHeight: '2.25rem', letterSpacing: '0rem', fontWeight: '400' }],
        'headline-small': ['1.5rem', { lineHeight: '2rem', letterSpacing: '0rem', fontWeight: '400' }],
        'title-large': ['1.375rem', { lineHeight: '1.75rem', letterSpacing: '0rem', fontWeight: '400' }],
        'title-medium': ['1rem', { lineHeight: '1.5rem', letterSpacing: '0.0094rem', fontWeight: '500' }],
        'title-small': ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '0.0063rem', fontWeight: '500' }],
        'body-large': ['1rem', { lineHeight: '1.5rem', letterSpacing: '0.0313rem', fontWeight: '400' }],
        'body-medium': ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '0.0156rem', fontWeight: '400' }],
        'body-small': ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.025rem', fontWeight: '400' }],
        'label-large': ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '0.0063rem', fontWeight: '500' }],
        'label-medium': ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.0313rem', fontWeight: '500' }],
        'label-small': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.0313rem', fontWeight: '500' }],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'glow-pulse': 'glow-pulse 2s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'glow-pulse': {
          '0%, 100%': { boxShadow: '0 0 20px rgb(var(--md-sys-color-primary-rgb) / 0.16)' },
          '50%': { boxShadow: '0 0 40px rgb(var(--md-sys-color-primary-rgb) / 0.34)' },
        },
      },
    },
  },
  plugins: [],
}
