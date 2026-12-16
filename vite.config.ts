import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import standalone from './scripts/standalone.mjs';

export default defineConfig({
  root: 'src',
  plugins: [react(), tailwindcss(), standalone],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    assetsInlineLimit: () => true,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
