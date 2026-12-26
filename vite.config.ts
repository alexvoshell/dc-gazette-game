import { defineConfig } from 'vitest/config';

export default defineConfig(({ command }) => ({
  // GitHub Pages serves this project below /dc-gazette-game/.
  // Keep local development at the origin root for the usual Vite URL.
  base: command === 'build' ? '/dc-gazette-game/' : '/',
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
}));
