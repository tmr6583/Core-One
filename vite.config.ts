import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  root: path.resolve(import.meta.dirname, 'Site'),
  // Arquivos estáticos copiados como estão para a raiz do build (favicon, logo e imagem de compartilhamento).
  publicDir: path.resolve(import.meta.dirname, 'public'),
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@dados': path.resolve(import.meta.dirname, 'Site/dados'),
      '@motor': path.resolve(import.meta.dirname, 'Site/motor'),
      '@cenarios': path.resolve(import.meta.dirname, 'Site/cenarios'),
      '@ui': path.resolve(import.meta.dirname, 'Site/ui'),
    },
  },
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
