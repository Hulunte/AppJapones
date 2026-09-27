import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    ...(mode === 'desktop'
      ? []
      : [VitePWA({
          registerType: 'autoUpdate',
          manifest: { name: 'App Japonés', short_name: 'Japonés', start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff' },
          workbox: { globPatterns: ['**/*.{js,css,html,ico,png,svg}'] },
        })]),
  ],
}))
