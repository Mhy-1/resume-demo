/// <reference types="vite/client" />

/** Folder of the decoders for scanned pages, with a slash at both ends. */
declare const __PDF_DECODERS__: string;

declare module 'pdfjs-dist/legacy/build/pdf.mjs' {
  export * from 'pdfjs-dist';
}
declare module 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';
