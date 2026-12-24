import 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';

/**
 * PDF.js imports a decoder when it meets the first scanned page. Importing both here puts them in
 * this worker ahead of time, so that opening a scan asks the network for nothing.
 */
const decoders = ['jbig2_nowasm_fallback.js', 'openjpeg_nowasm_fallback.js'];
const loaded = Promise.all(decoders.map((name) => import(/* @vite-ignore */ __PDF_DECODERS__ + name)));

addEventListener('message', ({ data, ports }) => {
  if (data === 'decoders') void loaded.then(() => ports[0].postMessage('here'));
});
