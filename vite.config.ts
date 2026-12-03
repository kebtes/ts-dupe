import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // WSL mounts do not always emit inotify events; polling keeps HMR in sync.
    watch: {
      usePolling: true,
      interval: 300,
    },
    proxy: {
      '/v1': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
      },
    },
  },
})
