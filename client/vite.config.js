import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js'
  },
  plugins: [react()],
  server: { port: 5173 }
})
