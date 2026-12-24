import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import react from '@vitejs/plugin-react';
import pdf from 'pdfjs-dist/package.json' with { type: 'json' };
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

import vercel from './vercel.json' with { type: 'json' };

/**
 * The headers of the live site, for "vite preview" too, so that what is tested is what is deployed.
 *
 * The content policy keeps the promise that a CV is never uploaded. "connect-src 'none'" blocks fetch,
 * XMLHttpRequest, WebSocket and beacons, and nothing can be loaded from another host. It has to be a
 * header: a worker obeys the policy it was delivered with, not a meta tag in the page.
 */
const headers = Object.fromEntries(
  vercel.headers
    .filter((rule) => rule.source === '/(.*)')
    .flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
);

const decoderFolder = `assets/pdf-decoders-${pdf.version}/`;
const decoders = ['jbig2_nowasm_fallback.js', 'openjpeg_nowasm_fallback.js'];
const licences = ['LICENSE_JBIG2', 'LICENSE_OPENJPEG', 'LICENSE_PDFJS_JBIG2', 'LICENSE_PDFJS_OPENJPEG'];

/** PDF.js loads the decoders of scanned pages by name from one folder, so they keep their names. */
const pdfDecoders = (): Plugin => {
  const read = (name: string) => readFileSync(join(import.meta.dirname, 'node_modules/pdfjs-dist/wasm', name));
  return {
    name: 'pdf-decoders',
    configureServer: (server) => {
      server.middlewares.use(`/${decoderFolder}`, (request, response, next) => {
        const name = decoders.find((file) => request.url === `/${file}`);
        if (!name) return next();
        response.setHeader('Content-Type', 'text/javascript');
        response.end(read(name));
      });
    },
    generateBundle() {
      for (const name of [...decoders, ...licences]) {
        this.emitFile({ type: 'asset', fileName: decoderFolder + name, source: read(name) });
      }
    },
  };
};

export default defineConfig({
  plugins: [react(), pdfDecoders()],
  define: { __PDF_DECODERS__: JSON.stringify(`/${decoderFolder}`) },
  worker: { format: 'es' },
  preview: { headers },
  build: { target: 'es2022', modulePreload: { polyfill: false }, assetsInlineLimit: 0, chunkSizeWarningLimit: 700 },
});
