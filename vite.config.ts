import { copyFileSync, cpSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { writeScrollPages } from './scripts/scroll-pages';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'versioned-schema-assets',
    closeBundle() {
      cpSync('schemas', 'dist/schemas', { recursive: true });
      mkdirSync('dist/specification', { recursive: true });
      cpSync('specification/v2', 'dist/specification/2.0.0', { recursive: true });
      copyFileSync('specification/README.md', 'dist/specification/1.0.0.md');
      writeScrollPages('dist');
    },
  }],
});
