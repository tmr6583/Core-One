import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  root: path.resolve(__dirname, 'Site'),
  publicDir: path.resolve(__dirname, 'Assets'),
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@dados': path.resolve(__dirname, 'Site/dados'),
      '@motor': path.resolve(__dirname, 'Site/motor'),
      '@cenarios': path.resolve(__dirname, 'Site/cenarios'),
      '@ui': path.resolve(__dirname, 'Site/ui'),
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
