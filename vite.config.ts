import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Emit classic non-module HTML so dist/index.html works both over file:// (double-click)
      // and over HTTP/HTTPS (GitHub Pages).
      {
        name: 'standalone-classic-html',
        apply: 'build' as const,
        transformIndexHtml(html: string): string {
          return html
            .replace(/<script\s+data-root-fallback[\s\S]*?<\/script>\s*/gi, '')
            .replace(/<script\s+type="module"\s+crossorigin\s+/gi, '<script defer ')
            .replace(/<script\s+type="module"\s+/gi, '<script defer ')
            .replace(/<link\s+rel="stylesheet"\s+crossorigin\s+/gi, '<link rel="stylesheet" ');
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "./src/assets/images/..." still resolve in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build' as const,
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rolldownOptions: {
        output: {
          format: 'iife' as const,
          name: 'NgheAnStudioApp',
          entryFileNames: 'assets/app.js',
          assetFileNames: (assetInfo: {names?: string[]}) => {
            const first = assetInfo.names?.[0] || '';
            if (first.endsWith('.css')) {
              return 'assets/app.css';
            }
            return 'assets/[name]-[hash][extname]';
          },
          codeSplitting: false,
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
