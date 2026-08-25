import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        // Matched by module path rather than by package name. The previous
        // object form keyed on 'react-dom' only matched react-dom's own entry,
        // so react-dom/client and scheduler fell through into the entry chunk —
        // react-vendor was 41kB while index carried 367kB.
        manualChunks(id) {
          if (!id.includes('node_modules')) return;

          const vendors = {
            'react-vendor': ['/react-dom/', '/react/', '/react-router/', '/react-router-dom/', '/scheduler/'],
            'i18n-vendor': ['/i18next/', '/react-i18next/', '/i18next-browser-languagedetector/', '/i18next-http-backend/'],
            'axios-vendor': ['/axios/'],
            // xlsx-republish is lazy loaded; keep it isolated so it stays out of
            // the initial payload.
            'xlsx-vendor': ['/xlsx-republish/'],
          };

          const normalized = id.replace(/\\/g, '/');
          for (const [chunk, patterns] of Object.entries(vendors)) {
            if (patterns.some(pattern => normalized.includes(`node_modules${pattern}`))) {
              return chunk;
            }
          }
        }
      }
    },
    chunkSizeWarningLimit: 1000,
    minify: 'esbuild',
    sourcemap: false,
    reportCompressedSize: true
  },
  esbuild: {
    drop: ['console', 'debugger'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', 'axios']
  }
})
