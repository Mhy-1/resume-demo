import { getDocument, OPS, PDFWorker } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFDocumentProxy } from 'pdfjs-dist';

import type { Opened } from './open';
import { pageLimit, readPdf } from './pdf-source';
import PdfWorker from './pdf.worker?worker';

// One worker for all files, started with this module. It is handed to PDF.js as our own: a worker
// that PDF.js makes itself is torn down with the file it was made for, also under the next file.
const port = new PdfWorker();
// The published types allow only null here, the documentation and the code take a Worker.
const worker = new PDFWorker({ port: port as unknown as null });

/** Resolves when a file of any kind can be opened without the network. */
export const decodersReady = new Promise<void>((resolve) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    resolve();
  };
  port.postMessage('decoders', [port2]);
});

export async function openPdf(data: Uint8Array): Promise<Opened> {
  const task = getDocument({
    data,
    worker,
    wasmUrl: __PDF_DECODERS__,
    useWasm: false,
    useSystemFonts: true,
    enableXfa: false,
    disableWorkerRendering: true,
    verbosity: 0,
  });
  const close = () => void task.destroy().catch(() => {});
  try {
    const file: PDFDocumentProxy = await task.promise;
    return {
      source: await readPdf(file, OPS),
      pages: { shown: Math.min(file.numPages, pageLimit), more: file.numPages > pageLimit },
      paint: async (page, width) => {
        const sheet = await file.getPage(page + 1);
        const viewport = sheet.getViewport({ scale: width / sheet.getViewport({ scale: 1 }).width });
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = Math.round(viewport.height);
        await sheet.render({ canvas, viewport }).promise;
        return canvas;
      },
      close,
    };
  } catch (error) {
    close();
    throw error;
  }
}
