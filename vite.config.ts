import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH is "/" for the subdomain ledger.saschauer.com.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    // Web app manifest + service worker: makes "Add to Home Screen" open full-screen
    // and caches the app shell so it starts instantly. Data always comes live from Supabase.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Daily Ledger',
        short_name: 'Ledger',
        description: 'Daily tasks, streaks and trainers',
        start_url: '.',
        display: 'standalone',
        background_color: '#F5F3EE',
        theme_color: '#1F4D3F',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { navigateFallbackDenylist: [/^\/auth/] },
    }),
  ],
});
