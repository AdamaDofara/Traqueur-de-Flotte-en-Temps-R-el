import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const BACKEND = 'http://localhost:8080'

// Le back n'a pas de CORS : en dev, tout passe par le proxy de Vite.
export default defineConfig({
  devtools: {
    apply: 'serve',
  },
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true },
      '/flottes': { target: BACKEND, changeOrigin: true },
      '/ws': {
        target: BACKEND,
        ws: true,
        changeOrigin: true,
        // Spring refuse la poignée de main WebSocket si l'Origin diffère de l'hôte
        // (aucune origine autorisée n'est déclarée sur /ws).
        configure: (proxy) => {
          proxy.on('proxyReqWs', (proxyReq) => {
            proxyReq.setHeader('origin', BACKEND)
          })
        },
      },
    },
  },
})
