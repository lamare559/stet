import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const externalSuiteSystem = path.resolve(__dirname, '../suite-system');
const fallbackSuiteSystem = path.resolve(__dirname, './src/suite-system-fallback');

let hasExternalSuiteSystem = false;
try {
  hasExternalSuiteSystem = fs.existsSync(externalSuiteSystem);
} catch {
  hasExternalSuiteSystem = false;
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@suite-system': hasExternalSuiteSystem ? externalSuiteSystem : fallbackSuiteSystem,
    },
  },
  server: {
    fs: {
      allow: ['.', '../suite-system'],
    },
  },
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['harper.js'],
  },
});
