import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Build output goes to dist/. scripts/postbuild.mjs then builds the service worker,
// writes version.json and _headers (CSP with the exact Supabase host, DR-38).
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    manifest: true,
    target: 'es2022',
  },
  server: { port: 5173, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'],
    environment: 'node',
  },
});
