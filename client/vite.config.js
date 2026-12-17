import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development the browser only talks to Vite. Requests starting with
    // /api are forwarded to the Express backend, so the frontend never
    // hard-codes the backend's address and the backend needs no CORS setup.
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
