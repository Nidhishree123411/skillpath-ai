import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Requests to /api and /static are forwarded to the Flask backend.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:5000',
      '/static': 'http://127.0.0.1:5000',
    },
  },
})
