import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const proxyTo = (target) => ({
  target,
  changeOrigin: true,
  configure(proxy) {
    proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'));
  },
});

export default defineConfig({
  plugins: [react()],
  publicDir: 'public',
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api/v1/auth': proxyTo('http://127.0.0.1:5101'),
      '/api/v1/enquiries': proxyTo('http://127.0.0.1:5112'),
      '/api': proxyTo('http://127.0.0.1:5100'),
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    proxy: {
      '/api/v1/auth': proxyTo('http://127.0.0.1:5101'),
      '/api/v1/enquiries': proxyTo('http://127.0.0.1:5102'),
      '/api': proxyTo('http://127.0.0.1:5100'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        admin: 'admin.html',
        adminLogin: 'admin-login.html',
      },
    },
  },
});
