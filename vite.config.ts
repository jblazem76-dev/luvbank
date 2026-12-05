import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['brand/*', 'icons/*'],
      manifest: {
        name: 'LuvBank', short_name: 'LuvBank', description: 'Your love ledger. A private, shared record for two.',
        theme_color: '#17151C', background_color: '#17151C', display: 'standalone', start_url: '/', orientation: 'portrait',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { maximumFileSizeToCacheInBytes: 12 * 1024 * 1024, globPatterns: ['**/*.{js,css,html,svg,webp,png,ttf,wasm,data}'], navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/faith/], globIgnores: ['faith/**'] },
    }),
  ],
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  worker: { format: 'es' },
})
