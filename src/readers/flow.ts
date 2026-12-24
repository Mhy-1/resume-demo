import { readDocx } from '../core/docx-read';
import { readsRightToLeft } from '../core/text';
import { typeset } from '../core/typeset';
import type { Block, Sheet } from '../core/typeset';
import type { Source } from '../core/types';
import type { Opened } from './open';
import { pageLimit } from './pdf-source';

const family = '"Schibsted Grotesk", Estedad, sans-serif';
const letter: Sheet = { width: 612, height: 792, margin: 64 };

/** Several times what the pages can hold in a size that can be read. */
const limits = { pages: pageLimit, letters: 200_000 };

export const openDocx = (bytes: Uint8Array) => {
  const { blocks, sheet } = readDocx(bytes);
  return setPages(blocks, sheet, 'docx');
};

export function openText(text: string): Promise<Opened> {
  // One letter more than will be set, so that a cut is noticed.
  const start = text.slice(0, limits.letters + 1);
  const rtl = readsRightToLeft([start]);
  const blocks = start
    .split(/\r\n?|\n/)
    .map((line): Block => ({ kind: 'text', runs: [{ text: line, size: 10.5, bold: false }], rtl }));
  return setPages(blocks, letter, 'txt');
}

async function setPages(blocks: readonly Block[], sheet: Sheet, format: Source['format']): Promise<Opened> {
  // Without them the page is set in a font of the system, which is still a page.
  await Promise.allSettled(['a', 'ا'].map((letter) => document.fonts.load(`500 16px ${family}`, letter)));
  const ruler = document.createElement('canvas').getContext('2d')!;
  const measure = (text: string, size: number, bold: boolean) => {
    ruler.font = `${bold ? 700 : 400} 100px ${family}`;
    return (ruler.measureText(text).width * size) / 100;
  };
  const { source, bullets, more } = typeset(blocks, sheet, measure, format, limits);

  return {
    source,
    pages: { shown: source.pages.length, more },
    paint: (page, width) => {
      const { width: points, height } = source.pages[page];
      const scale = width / points;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = Math.round(height * scale);
      const pen = canvas.getContext('2d')!;
      pen.fillStyle = '#fff';
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.fillStyle = '#151515';
      for (const item of source.items.filter((other) => other.page === page)) {
        pen.font = `${item.font === 'bold' ? 700 : 400} ${item.size * scale}px ${family}`;
        pen.direction = item.rtl ? 'rtl' : 'ltr';
        pen.textAlign = item.rtl ? 'right' : 'left';
        pen.fillText(item.text, (item.rtl ? item.x + item.width : item.x) * scale, (item.y + item.size * 0.8) * scale);
      }
      for (const dot of bullets.filter((other) => other.page === page)) {
        pen.beginPath();
        pen.arc((dot.x + dot.width / 2) * scale, dot.y * scale, (dot.width / 2) * scale, 0, Math.PI * 2);
        pen.fill();
      }
      pen.fillStyle = '#d9d9d6';
      for (const picture of source.pictures.filter((other) => other.page === page)) {
        pen.fillRect(picture.x * scale, picture.y * scale, picture.width * scale, picture.height * scale);
      }
      return Promise.resolve(canvas);
    },
    close: () => {},
  };
}
