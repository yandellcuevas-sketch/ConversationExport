import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages base path: /ConversationExport/
export default defineConfig({
  plugins: [react()],
  base: '/ConversationExport/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('react') || id.includes('react-dom')) return 'vendor'
          if (id.includes('jszip')) return 'zip'
          if (id.includes('react-virtual')) return 'virtual'
          if (id.includes('date-fns')) return 'dates'
        },
      },
    },
  },
})
