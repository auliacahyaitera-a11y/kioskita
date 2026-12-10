import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Kioskita — frontend Cloudflare Pages.
// Semua data lewat Workers API (VITE_API_URL). Frontend tidak pernah
// menyimpan kunci rahasia server dan tidak pernah query database langsung.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
})
