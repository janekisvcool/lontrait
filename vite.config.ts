import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Ścieżki względne: aplikacja działa pod dowolnym adresem, także login.github.io/lontrait/
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}', '**/newsreader-latin{,-ext}-opsz-normal*.woff2'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // Nagrania i model wymowy zapisują się przy pierwszym użyciu, a nie wszystkie naraz.
        runtimeCaching: [
          { urlPattern: /\/glos\/[0-9a-f]{16}\.mp3$/, handler: 'CacheFirst', options: { cacheName: 'glos', cacheableResponse: { statuses: [200] } } },
          { urlPattern: /\/wymowa\/model\.bin$/, handler: 'CacheFirst', options: { cacheName: 'wymowa', cacheableResponse: { statuses: [200] } } },
        ],
      },
      manifest: {
        name: 'Lontra',
        short_name: 'Lontra',
        description: 'Nauka włoskiego po polsku, 15 minut dziennie, także offline.',
        lang: 'pl',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
})
