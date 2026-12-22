import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      colors: {
        surface: {
          bg: 'rgb(var(--color-surface-bg) / <alpha-value>)',
          card: 'rgb(var(--color-surface-card) / <alpha-value>)',
          muted: 'rgb(var(--color-surface-muted) / <alpha-value>)',
          dark: 'rgb(var(--color-surface-dark) / <alpha-value>)',
        },
        ink: {
          primary: 'rgb(var(--color-ink-primary) / <alpha-value>)',
          secondary: 'rgb(var(--color-ink-secondary) / <alpha-value>)',
          disabled: 'rgb(var(--color-ink-disabled) / <alpha-value>)',
        },
        border: {
          DEFAULT: 'rgb(var(--color-border) / <alpha-value>)',
          strong: 'rgb(var(--color-border-strong) / <alpha-value>)',
        },
        brand: {
          primary: 'rgb(var(--color-brand-primary) / <alpha-value>)',
          'primary-pressed': 'rgb(var(--color-brand-primary-pressed) / <alpha-value>)',
          light: 'rgb(var(--color-brand-light) / <alpha-value>)',
          accent: 'rgb(var(--color-brand-accent) / <alpha-value>)',
        },
        unit: {
          borracharia: {
            DEFAULT: 'rgb(var(--color-unit-borracharia) / <alpha-value>)',
            dark: 'rgb(var(--color-unit-borracharia-dark) / <alpha-value>)',
            light: 'rgb(var(--color-unit-borracharia-light) / <alpha-value>)',
          },
          mecanica: {
            DEFAULT: 'rgb(var(--color-unit-mecanica) / <alpha-value>)',
            dark: 'rgb(var(--color-unit-mecanica-dark) / <alpha-value>)',
            light: 'rgb(var(--color-unit-mecanica-light) / <alpha-value>)',
          },
        },
        whatsapp: {
          DEFAULT: '#15803D', // Green 700
          pressed: '#166534', // Green 800
        },
        status: {
          success: {
            bg: 'rgb(var(--color-status-success-bg) / <alpha-value>)',
            border: 'rgb(var(--color-status-success-border) / <alpha-value>)',
            text: 'rgb(var(--color-status-success-text) / <alpha-value>)',
            solid: 'rgb(var(--color-status-success-solid) / <alpha-value>)',
          },
          warning: {
            bg: 'rgb(var(--color-status-warning-bg) / <alpha-value>)',
            border: 'rgb(var(--color-status-warning-border) / <alpha-value>)',
            text: 'rgb(var(--color-status-warning-text) / <alpha-value>)',
            solid: 'rgb(var(--color-status-warning-solid) / <alpha-value>)',
          },
          danger: {
            bg: 'rgb(var(--color-status-danger-bg) / <alpha-value>)',
            border: 'rgb(var(--color-status-danger-border) / <alpha-value>)',
            text: 'rgb(var(--color-status-danger-text) / <alpha-value>)',
            solid: 'rgb(var(--color-status-danger-solid) / <alpha-value>)',
          },
          info: {
            bg: 'rgb(var(--color-status-info-bg) / <alpha-value>)',
            border: 'rgb(var(--color-status-info-border) / <alpha-value>)',
            text: 'rgb(var(--color-status-info-text) / <alpha-value>)',
            solid: 'rgb(var(--color-status-info-solid) / <alpha-value>)',
          },
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1rem' }],             // 12px
        'xs-safe': ['0.8125rem', { lineHeight: '1.125rem' }], // 13px (metadados e badges técnicos)
        sm: ['0.875rem', { lineHeight: '1.25rem' }],         // 14px
        base: ['0.875rem', { lineHeight: '1.375rem' }],      // 14px (corpo SaaS padrão)
        lg: ['0.9375rem', { lineHeight: '1.375rem' }],       // 15px (botões e labels)
        xl: ['1.0625rem', { lineHeight: '1.5rem' }],         // 17px (títulos de seção e KPIs)
        '2xl': ['1.25rem', { lineHeight: '1.75rem' }],       // 20px (cabeçalhos e totais)
        '3xl': ['1.5rem', { lineHeight: '2rem' }],           // 24px (métricas destaque)
      },
      spacing: {
        touch: '3rem',        // 48px - área mínima de toque
        'touch-lg': '3.25rem', // 52px - altura padrão de botão/input
      },
      minHeight: {
        touch: '3rem',        // 48px
        'touch-lg': '3.25rem', // 52px
      },
      minWidth: {
        touch: '3rem',        // 48px
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(9, 9, 11, 0.05)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};

export default config;
