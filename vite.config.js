import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    sourcemap: false,
    cssCodeSplit: true,
    chunkSizeWarningLimit: 500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('react-router-dom')) return 'react'
          if (id.includes('node_modules/recharts')) return 'charts'
          if (id.includes('node_modules/jspdf') || id.includes('node_modules/jspdf-autotable')) return 'pdf'
          if (id.includes('node_modules/tesseract.js')) return 'ocr'
          if (id.includes('node_modules/@supabase')) return 'supabase'
          if (id.includes('node_modules/date-fns') || id.includes('node_modules/clsx') || id.includes('node_modules/react-hot-toast')) return 'vendor'
        },
      },
    },
  },
  server: {
    port: 3000,
    open: true,
  },
})
