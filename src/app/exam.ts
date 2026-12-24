import { examine } from '../core/examine';
import type { Report } from '../core/examine';
import { writeDocx } from '../core/docx-write';
import { rebuild } from '../core/plain';
import type { PlainCv } from '../core/plain';
import type { Source } from '../core/types';
import { openFile } from '../readers/open';
import type { Opened } from '../readers/open';

export type SampleId = 'designed' | 'plain' | 'arabic';

/** What is on the light box when the page opens in each language. */
export const firstSample: Readonly<Record<'en' | 'ar', SampleId>> = { en: 'designed', ar: 'arabic' };

/** One CV on the light box: what the engine says about it, and how to see its pages. */
export interface Exam {
  readonly key: string;
  readonly fileName: string;
  readonly report: Report;
  /** The same CV in one column, before its owner corrects it. */
  readonly plain: PlainCv;
  readonly pages: Opened['pages'];
  /** Set by this site, because the file stores no positions. */
  readonly setHere: boolean;
  readonly picture: (page: number) => Promise<string>;
  readonly discard: () => void;
}

const samples: Record<
  SampleId,
  { fileName: string; load: () => Promise<[{ default: unknown }, { default: string }]> }
> = {
  designed: {
    fileName: 'mara-ellison.pdf',
    load: () => Promise.all([import('../samples/designed.json'), import('../samples/designed.webp')]),
  },
  plain: {
    fileName: 'mara-ellison-plain.pdf',
    load: () => Promise.all([import('../samples/plain.json'), import('../samples/plain.webp')]),
  },
  arabic: {
    fileName: 'noura-alsalem.pdf',
    load: () => Promise.all([import('../samples/arabic.json'), import('../samples/arabic.webp')]),
  },
};

/** Sharp enough for a phone that brings the page closer, for a page of any shape a CV can have. */
const pictureWidth = 1500;
const pictureArea = 6e6;

export async function loadSample(id: SampleId): Promise<Exam> {
  const [source, picture] = await samples[id].load();
  const report = examine(source.default as Source);
  return {
    key: id,
    fileName: samples[id].fileName,
    report,
    plain: rebuild(report),
    pages: { shown: 1, more: false },
    setHere: false,
    picture: () => Promise.resolve(picture.default),
    discard: () => {},
  };
}

let opened = 0;

export async function loadFile(file: File): Promise<Exam> {
  return fromOpened(`file-${++opened}`, file.name, await openFile(file));
}

/** The plain version, written as a Word file and read back by the same reader as any other file. */
export async function loadPlain(cv: PlainCv, page: { width: number; height: number }): Promise<Exam> {
  const { openDocx } = await import('../readers/flow');
  return fromOpened('plain', 'plain.docx', await openDocx(writeDocx(cv, page)));
}

function fromOpened(key: string, fileName: string, { source, pages, paint, close }: Opened): Exam {
  const pictures = new Map<number, Promise<string>>();
  const report = examine(source);
  const draw = async (page: number) => {
    const { width, height } = source.pages[page];
    const canvas = await paint(page, Math.round(Math.min(pictureWidth, Math.sqrt((pictureArea * width) / height))));
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    if (!blob) throw new Error('The browser gave no picture for this page.');
    return URL.createObjectURL(blob);
  };
  return {
    key,
    fileName,
    report,
    plain: rebuild(report),
    pages,
    setHere: source.format !== 'pdf',
    picture: (page) => {
      if (!pictures.has(page)) pictures.set(page, draw(page));
      return pictures.get(page)!;
    },
    discard: () => {
      pictures.forEach((picture) => void picture.then(URL.revokeObjectURL, () => {}));
      close();
    },
  };
}
