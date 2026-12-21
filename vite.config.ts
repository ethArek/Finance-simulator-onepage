import { VitePWA } from 'vite-plugin-pwa'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'
export default defineConfig({
  build: { rollupOptions: { output: { manualChunks: { validation: ['zod'] } } } },
  base: process.env.BASE_PATH || '/',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,woff2,svg,png,webmanifest}'] },
      manifest: {
        name: 'Finora – Symulator inwestycji',
        short_name: 'Finora',
        lang: 'pl',
        theme_color: '#0b0d14',
        background_color: '#0b0d14',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [192, 512].map((n) => ({
          src: 'icons/' + n + '.png',
          sizes: n + 'x' + n,
          type: 'image/png',
          purpose: 'any maskable',
        })),
      },
    }),
  ],
  test: { include: ['tests/{unit,integration}/**/*.test.{ts,tsx}'] },
})
