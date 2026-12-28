import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const proxy = {
    '/api': {
      target: env.VITE_API_URL || 'https://glowerora-api.onrender.com',
      changeOrigin: true,
      secure: true,
    },
  };
  return {
    // GitHub Pages serves this project from a repository subpath; Vercel serves it at the domain root.
    base: process.env.VERCEL ? '/' : '/glowerora/',
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  };
});
