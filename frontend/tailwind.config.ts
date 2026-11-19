import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          bg: '#F1F5F9',      // Slate 100 - Fundo geral antirreflexo
          card: '#FFFFFF',    // Branco puro para cartões e inputs
          muted: '#E2E8F0',   // Slate 200 - Desabilitado / secundário
        },
        ink: {
          primary: '#0F172A',   // Slate 900 - Contraste 16:1 no branco
          secondary: '#334155', // Slate 700 - Contraste 9.3:1 no branco
          disabled: '#64748B',  // Slate 500 - Contraste 4.6:1 no branco
        },
        border: {
          DEFAULT: '#94A3B8', // Slate 400 - Visível sob luz solar
          strong: '#475569',  // Slate 600 - Borda de destaque
        },
        brand: {
          primary: '#1E40AF',         // Blue 800 - Ação principal (8.7:1)
          'primary-pressed': '#1E3A8A', // Blue 900 - Pressionado (10.3:1)
          light: '#DBEAFE',           // Blue 100 - Seleção ativa
        },
        unit: {
          borracharia: {
            DEFAULT: '#1D4ED8', // Blue 700
            dark: '#1E3A8A',    // Blue 900
            light: '#DBEAFE',   // Blue 100
          },
          mecanica: {
            DEFAULT: '#C2410C', // Orange 700
            dark: '#7C2D12',    // Orange 900
            light: '#FFEDD5',   // Orange 100
          },
        },
        whatsapp: {
          DEFAULT: '#15803D', // Green 700
          pressed: '#166534', // Green 800
        },
        status: {
          success: {
            bg: '#DCFCE7',
            border: '#15803D',
            text: '#14532D',
            solid: '#15803D',
          },
          warning: {
            bg: '#FEF3C7',
            border: '#B45309',
            text: '#78350F',
            solid: '#B45309',
          },
          danger: {
            bg: '#FEE2E2',
            border: '#B91C1C',
            text: '#7F1D1D',
            solid: '#B91C1C',
          },
          info: {
            bg: '#DBEAFE',
            border: '#1D4ED8',
            text: '#1E3A8A',
            solid: '#1D4ED8',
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
        'xs-safe': ['1rem', { lineHeight: '1.375rem' }],     // 16px (mínimo absoluto)
        base: ['1.125rem', { lineHeight: '1.625rem' }],      // 18px (padrão do sistema)
        lg: ['1.25rem', { lineHeight: '1.75rem' }],          // 20px (botões e labels)
        xl: ['1.375rem', { lineHeight: '1.875rem' }],        // 22px (títulos e valores)
        '2xl': ['1.625rem', { lineHeight: '2.125rem' }],     // 26px (placas e totais)
        '3xl': ['2rem', { lineHeight: '2.5rem' }],           // 32px (valores principais)
      },
      spacing: {
        touch: '3rem',      // 48px - área mínima de toque
        'touch-lg': '3.5rem', // 56px - altura padrão de botão/input
      },
      minHeight: {
        touch: '3rem',      // 48px
        'touch-lg': '3.5rem', // 56px
      },
      minWidth: {
        touch: '3rem',      // 48px
      },
    },
  },
  plugins: [],
};

export default config;
