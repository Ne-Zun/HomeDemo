import { defineConfig, loadEnv } from 'vite'
import assistant from './api/assistant.mjs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'local-assistant',
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), ['GEMINI_API_KEY','MOC_AI_CODE']))
      server.middlewares.use('/api/assistant', assistant)
    }
  }],
  server: {
    port: 5173,
    open: false
  }
})
