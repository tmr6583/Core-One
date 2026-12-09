import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@dados': path.resolve(__dirname, 'Site/dados'),
      '@motor': path.resolve(__dirname, 'Site/motor'),
      '@cenarios': path.resolve(__dirname, 'Site/cenarios'),
      '@ui': path.resolve(__dirname, 'Site/ui'),
    },
  },
  test: {
    root: path.resolve(__dirname),
    include: ['Testes/**/*.test.ts'],
    environment: 'node',
  },
});
