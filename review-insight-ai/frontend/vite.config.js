import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig(({ mode }) => ({
  base: './', plugins: [react(), tailwind()],
  build: { outDir: mode === 'artifact' ? 'dist-artifact' : 'dist', chunkSizeWarningLimit: 1200, modulePreload: false },
  server: { proxy: { '/api': 'http://localhost:8000' }, fs: { allow: ['..'] } },
}))
