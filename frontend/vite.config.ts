import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 5173/5174 sit inside a Windows reserved port range (Hyper-V/WSL/Docker winnat), so listening there fails with EACCES.
    port: 5001,
    // Same-origin API in dev, so EventSource needs no CORS. SSE passes through unbuffered.
    proxy: {
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true },
    },
  },
})
