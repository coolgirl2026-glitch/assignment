import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // The React app calls "/api/..." on its own origin (localhost:5173).
    // Vite forwards those requests to Express on :5000. The browser therefore
    // sees ONE site, so the httpOnly auth cookie is a normal first-party cookie
    // (SameSite=Lax works, no CORS headaches). Production does the same with a
    // Vercel rewrite.
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: false },
    },
  },
});
