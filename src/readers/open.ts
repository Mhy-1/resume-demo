import { decodeText } from '../core/decode';
import type { Source } from '../core/types';

export interface Opened {
  readonly source: Source;
  readonly pages: { readonly shown: number; readonly more: boolean };
  /** Draws a page the way a person sees it, that many pixels wide. */
  readonly paint: (page: number, width: number) => Promise<HTMLCanvasElement>;
  /** Gives back the memory of the file. */
  readonly close: () => void;
}

export type Refusal = 'type' | 'doc' | 'size' | 'password' | 'broken';

export class RefusedFile extends Error {
  constructor(readonly reason: Refusal) {
    super(reason);
  }
}

const sizeLimit = 20 * 1024 * 1024;

/** Reads a file in this browser. The first bytes decide what it is, because names can be wrong. */
export async function openFile(file: File): Promise<Opened> {
  if (file.size > sizeLimit) throw new RefusedFile('size');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (...codes: number[]) => codes.every((code, index) => bytes[index] === code);

  try {
    // Some programs write a few bytes before the mark of a PDF.
    if (new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF-'))
      return await (await import('./pdf')).openPdf(bytes);
    if (starts(0x50, 0x4b)) return await (await import('./flow')).openDocx(bytes);
    if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new RefusedFile('doc');
    if (/\.(txt|text|md)$/i.test(file.name) || file.type.startsWith('text/'))
      return await (await import('./flow')).openText(decodeText(bytes));
  } catch (error) {
    if (error instanceof RefusedFile) throw error;
    throw new RefusedFile(error instanceof Error && error.name === 'PasswordException' ? 'password' : 'broken');
  }
  throw new RefusedFile('type');
}

/** Fetches the readers while nothing else happens, so that opening a file asks the network for nothing. */
export async function warmReaders(): Promise<void> {
  const [{ decodersReady }] = await Promise.all([import('./pdf'), import('./flow')]);
  await decodersReady;
}
