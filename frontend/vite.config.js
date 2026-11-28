import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Backend (FastAPI) address used by the dev-server proxy.
const API_TARGET = process.env.VITE_API_TARGET || 'http://127.0.0.1:8000'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  // `npm run build` output is served by FastAPI at /ui/, so assets need that prefix.
  base: command === 'build' ? '/ui/' : '/',
  server: {
    // In dev (`npm run dev`), forward API calls to FastAPI so the browser sees one origin (no CORS).
    proxy: {
      '/chat': API_TARGET,
      '/ingest': API_TARGET,
      '/upload': API_TARGET,
      '/documents': API_TARGET,
      '/health': API_TARGET,
    },
  },
}))
