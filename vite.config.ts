import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Porta fixa: o salvamento automático do navegador é separado por endereço.
  server: { port: 5317, strictPort: true },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})
