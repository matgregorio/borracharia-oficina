import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      colors: {
        surface: {
          bg: '#F8FAFC',      // Slate 50 - Industrial Studio Light background
          card: '#FFFFFF',    // Pure white elevated panel
          muted: '#F1F5F9',   // Slate 100 - Recessed track / secondary surface
          dark: '#09090B',    // Zinc 950 - Dark graphite header & technical chrome
        },
        ink: {
          primary: '#09090B',   // Zinc 950 - High-precision primary ink
          secondary: '#52525B', // Zinc 600 - Technical secondary metadata
          disabled: '#94A3B8',  // Slate 400 - Muted placeholder & disabled
        },
        border: {
          DEFAULT: '#E2E8F0', // Slate 200 - 1px hairline border
          strong: '#CBD5E1',  // Slate 300 - 1px emphasized border
        },
        brand: {
          primary: '#0F172A',           // Slate 900 - Executive primary CTA
          'primary-pressed': '#1E293B', // Slate 800 - Pressed state
          light: '#F1F5F9',             // Slate 100 - Active neutral selection
          accent: '#2563EB',            // Cobalt 600 - Technical focus & active indicator
        },
        unit: {
          borracharia: {
            DEFAULT: '#2563EB', // Cobalt 600
            dark: '#1E3A8A',    // Blue 900
            light: '#EFF6FF',   // Blue 50
          },
          mecanica: {
            DEFAULT: '#D97706', // Amber 600
            dark: '#78350F',    // Amber 900
            light: '#FFFBEB',   // Amber 50
          },
        },
        whatsapp: {
          DEFAULT: '#15803D', // Green 700
          pressed: '#166534', // Green 800
        },
        status: {
          success: {
            bg: '#F0FDF4',
            border: '#BBF7D0',
            text: '#166534',
            solid: '#15803D',
          },
          warning: {
            bg: '#FFFBEB',
            border: '#FDE68A',
            text: '#92400E',
            solid: '#D97706',
          },
          danger: {
            bg: '#FEF2F2',
            border: '#FECACA',
            text: '#991B1B',
            solid: '#DC2626',
          },
          info: {
            bg: '#EFF6FF',
            border: '#BFDBFE',
            text: '#1E40AF',
            solid: '#2563EB',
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
