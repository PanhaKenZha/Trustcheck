import { defineConfig } from 'vite';
import { authMiddleware } from './server/auth.js';

export default defineConfig({
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.trustcheck/**'] },
  },
  preview: {
    allowedHosts: ['.trycloudflare.com'],
  },
  plugins: [{
    name: 'trustcheck-auth',
    configureServer(server) {
      server.middlewares.use(authMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(authMiddleware);
    },
  }],
});
