import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts?(x)'],
    setupFiles: ['src/test/setup.ts'],
    // svg2pdf.js: o Node pegaria o bundle UMD (que espera jsPDF global); inline usa o módulo ES, como o navegador
    server: { deps: { inline: ['svg2pdf.js'] } },
  },
})
