import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const basePath = process.env.VITE_BASE_PATH || '/';
  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
  const withBase = (p: string) => `${normalizedBase}${p.replace(/^\//, '')}`;

  return {
  base: normalizedBase,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: [
        'icons/icon-192x192.png',
        'icons/icon-512x512.png',
        'icons/apple-touch-icon.png',
        'icons/icon.svg',
      ],
      manifest: {
        id: normalizedBase,
        name: 'Oficina — Borracharia e Mecânica de Motos',
        short_name: 'Oficina',
        description: 'Sistema de gestão operacional e financeira para Borracharia e Mecânica de Motos',
        theme_color: '#09090B',
        background_color: '#F8FAFC',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait',
        start_url: normalizedBase,
        scope: normalizedBase,
        lang: 'pt-BR',
        categories: ['business', 'productivity', 'finance'],
        icons: [
          {
            src: withBase('icons/icon-192x192.png'),
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: withBase('icons/icon-192x192.png'),
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: withBase('icons/icon-512x512.png'),
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: withBase('icons/icon-512x512.png'),
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: withBase('icons/icon.svg'),
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
        shortcuts: [
          {
            name: 'Abrir Nova OS',
            short_name: 'Nova OS',
            description: 'Dar entrada em veículo e abrir Ordem de Serviço',
            url: withBase('ordens-servico/nova'),
            icons: [{ src: withBase('icons/icon-192x192.png'), sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Clientes e Placas',
            short_name: 'Clientes',
            description: 'Consultar placa ou cadastrar cliente',
            url: withBase('clientes'),
            icons: [{ src: withBase('icons/icon-192x192.png'), sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Estoque de Peças e Pneus',
            short_name: 'Estoque',
            description: 'Consultar saldo e preços no estoque',
            url: withBase('estoque'),
            icons: [{ src: withBase('icons/icon-192x192.png'), sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: withBase('index.html'),
        navigateFallbackDenylist: [/^\/api\//, /^\/healthz/],
      },
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
              return 'vendor-react';
            }
          }
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    cache: false,
    testTimeout: 10000,
  },
  };
});
