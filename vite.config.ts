import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  // Ścieżki względne: aplikacja działa pod dowolnym adresem, także login.github.io/lontrait/
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // `--mode podglad`: wersja próbna bez trybu offline
      disable: mode === 'podglad',
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'] },
      manifest: {
        name: 'Lontra',
        short_name: 'Lontra',
        description: 'Nauka włoskiego po polsku, 15 minut dziennie, także offline.',
        lang: 'pl',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#f2f6f5',
        background_color: '#f2f6f5',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
}))
