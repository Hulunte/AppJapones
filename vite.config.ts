import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  // Tauri supplies this address when running on a physical mobile device.
  // Desktop development keeps the default localhost binding.
  const tauriDevHost = process.env.TAURI_DEV_HOST

  return {
    plugins: [
      react(),
      ...(mode === 'desktop'
        ? []
        : [VitePWA({
            registerType: 'autoUpdate',
            manifest: { name: 'MizuKanji — Japonés que permanece', short_name: 'MizuKanji', description: 'Aprende japonés y kanji con repasos que permanecen.', lang: 'es', start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff' },
            workbox: { globPatterns: ['**/*.{js,css,html,ico,png,svg}'] },
          })]),
    ],
    server: {
      host: tauriDevHost || false,
      strictPort: true,
      ...(tauriDevHost
        ? { hmr: { protocol: 'ws', host: tauriDevHost, port: 5173 } }
        : {}),
    },
  }
})
