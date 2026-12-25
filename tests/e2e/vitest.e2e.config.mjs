import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const srcDir = fileURLToPath(new URL('../../src', import.meta.url));

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/e2e/**/*.e2e.mjs'],
    testTimeout: 45000,
  },
  resolve: {
    alias: {
      '@': srcDir,
    },
  },
});
