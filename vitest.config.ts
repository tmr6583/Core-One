import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@dados': path.resolve(import.meta.dirname, 'Site/dados'),
      '@motor': path.resolve(import.meta.dirname, 'Site/motor'),
      '@cenarios': path.resolve(import.meta.dirname, 'Site/cenarios'),
      '@ui': path.resolve(import.meta.dirname, 'Site/ui'),
    },
  },
  test: {
    root: path.resolve(import.meta.dirname),
    include: ['Testes/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
