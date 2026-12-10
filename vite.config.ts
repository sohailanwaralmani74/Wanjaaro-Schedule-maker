import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

const DEFAULT_CANONICAL_ORIGIN = 'https://wanjaaro.com';

export default defineConfig(() => {
  const basePath = process.env.VITE_BASE_PATH || '/';
  const siteUrl = (process.env.VITE_SITE_URL || '').replace(/\/+$/, '');

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ and finalizes GitHub Pages artifacts (404 fallback + dynamic origin rewrite)
      {
        name: 'github-pages-and-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const rootDir = import.meta.dirname;
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }

          if (!fs.existsSync(distDir)) return;

          // Rewrite canonical/sitemap/robots URLs when deploying with VITE_SITE_URL (e.g. GitHub Pages)
          if (siteUrl) {
            const rewriteTargets = [
              'index.html',
              'about.html',
              'contact.html',
              'privacy-policy.html',
              'sitemap.xml',
              'robots.txt',
            ];
            for (const file of rewriteTargets) {
              const filePath = path.join(distDir, file);
              if (fs.existsSync(filePath)) {
                const raw = fs.readFileSync(filePath, 'utf8');
                const updated = raw.split(DEFAULT_CANONICAL_ORIGIN).join(siteUrl);
                fs.writeFileSync(filePath, updated, 'utf8');
              }
            }
          }

          // Provide 404.html fallback for clean routes (/about, /contact, /privacy-policy) on GitHub Pages
          const indexHtmlPath = path.join(distDir, 'index.html');
          const fallback404Path = path.join(distDir, '404.html');
          if (fs.existsSync(indexHtmlPath)) {
            fs.copyFileSync(indexHtmlPath, fallback404Path);
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rolldownOptions: {
        input: {
          main: path.resolve(import.meta.dirname, 'index.html'),
          about: path.resolve(import.meta.dirname, 'about.html'),
          contact: path.resolve(import.meta.dirname, 'contact.html'),
          privacy: path.resolve(import.meta.dirname, 'privacy-policy.html'),
        },
        output: {
          manualChunks(id: string) {
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'vendor-icons';
            }
          },
        },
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
