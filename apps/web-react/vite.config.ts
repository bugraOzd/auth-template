import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Serves the files of the theme that index.html loads by name, so that they keep their names. */
function theme(): Plugin {
  const files: Record<string, string> = {
    'logo.svg': 'image/svg+xml',
    'color-scheme.js': 'text/javascript',
  };
  const read = (file: string) => {
    const url = import.meta.resolve(`@auth-template/theme/${file}`);
    return readFileSync(new URL(url));
  };
  return {
    name: 'theme',
    configureServer(server) {
      for (const [file, type] of Object.entries(files)) {
        server.middlewares.use(`/theme/${file}`, (_request, response) => {
          response.setHeader('Content-Type', type).end(read(file));
        });
      }
    },
    generateBundle() {
      for (const file of Object.keys(files)) {
        this.emitFile({ type: 'asset', fileName: `theme/${file}`, source: read(file) });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), theme()],
  server: {
    port: 4200,
    strictPort: true,
    // The browser only talks to the web origin, so the auth cookies stay same-site.
    proxy: { '/api': { target: process.env['API_PROXY_TARGET'] ?? 'http://localhost:3000' } },
  },
  // Every name in this folder has a hash of the content. nginx lets browsers keep these files.
  build: { assetsDir: 'hashed' },
  test: { environment: 'jsdom', globals: true, include: ['src/**/*.spec.{ts,tsx}'] },
});
