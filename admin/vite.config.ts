import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // The shop runs on 5173, the admin panel on 5180 (5174 and up are where
    // Vite moves other projects when 5173 is busy). strictPort: fail
    // instead of quietly taking another port, so links and tests keep working.
    port: 5180,
    strictPort: true,
    // Forward /api and product images to the NestJS backend, like the shop does
    proxy: {
      '/api': 'http://localhost:3000',
      '/images': 'http://localhost:3000',
    },
  },
})
