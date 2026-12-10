import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The browser only talks to this server, so the API needs no CORS setup.
    proxy: { '/api': process.env.API_URL || 'http://localhost:5000' },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{js,jsx}'],
    unstubGlobals: true,
  },
});
