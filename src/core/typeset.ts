import { hasArabicLetter, hasLatinLetter } from './text';
import type { Box, Part, Picture, Source, TextItem } from './types';

export interface Run {
  readonly text: string;
  readonly size: number;
  readonly bold: boolean;
}

export type Block =
  | {
      readonly kind: 'text';
      readonly runs: readonly Run[];
      readonly rtl: boolean;
      readonly bullet?: boolean;
      readonly before?: number;
      readonly align?: 'start' | 'center' | 'end';
      /** Where the text after the last tab ends, in points from the left margin. Dates are usually set this way. */
      readonly endStop?: number;
      readonly part?: Part;
    }
  | {
      readonly kind: 'table';
      readonly part?: Part;
      readonly rows: readonly (readonly (readonly Block[])[])[];
      readonly widths: readonly number[];
      readonly rtl: boolean;
    }
  | { readonly kind: 'picture'; readonly width: number; readonly height: number };

export interface Sheet {
  readonly width: number;
  readonly height: number;
  readonly margin: number;
}

/** Width of a text in points. The browser measures with a canvas, the tests with a fixed pitch. */
export type Measure = (text: string, size: number, bold: boolean) => number;

export interface Typeset {
  readonly source: Source;
  /** List bullets. They are drawn on the page but are not text, in the file or here. */
  readonly bullets: readonly (Box & { readonly page: number })[];
  /** Whether there was more than the limits let through. */
  readonly more: boolean;
}

/**
 * Word and text files hold no positions, so their page is set here. It is an honest page, not a copy
 * of what Word would print. The stored order is the order of the blocks, table cells one by one.
 *
 * The words that come out are the words that went in: no line end, tab or change of type ever cuts
 * a word in two or joins two into one.
 */
export function typeset(
  blocks: readonly Block[],
  sheet: Sheet,
  measure: Measure,
  format: Source['format'],
  limits = { pages: Infinity, letters: Infinity },
): Typeset {
  const items: TextItem[] = [];
  const pictures: Picture[] = [];
  const bullets: (Box & { page: number })[] = [];
  const last = sheet.height - sheet.margin;
  let pages = 1;
  let more = false;
  let room = limits.letters;

  /** Takes a paragraph while there is room for it, and ends at a whole word where there is not. */
  const take = (runs: readonly Run[]): readonly Run[] => {
    const text = runs.map((run) => run.text).join('');
    if (text.length <= room) {
      room -= text.length;
      return runs;
    }
    let end = room;
    while (end > 0 && /\S/u.test(text[end])) end -= 1;
    room = 0;
    more = true;
    return runs.flatMap((run) => {
      const kept = run.text.slice(0, end);
      end -= kept.length;
      return kept ? [{ ...run, text: kept }] : [];
    });
  };

  /**
   * Sets blocks down a column and returns where the column ends, counted over all pages. A block that
   * says where it is kept, such as a text box, keeps that inside a table too.
   */
  const setColumn = (column: readonly Block[], left: number, width: number, top: number, part?: Part): number => {
    let y = top;
    for (const block of column) {
      if (more) break;
      if (block.kind === 'text') y = setText(block, left, width, y, block.part ?? part);
      else if (block.kind === 'table') y = setTable(block, left, width, y, block.part ?? part);
      else {
        const scale = Math.min(1, width / block.width, (last - sheet.margin) / block.height);
        const size = { width: block.width * scale, height: block.height * scale };
        const place = fit(y, size.height);
        if (!place) break;
        pictures.push({ page: place.page, x: left, y: place.y, ...size });
        y = place.page * sheet.height + place.y + size.height + 6;
      }
    }
    return y;
  };

  /** Finds room for a line or a picture, on the next page if need be. Null when there is no next page. */
  const fit = (y: number, height: number): { page: number; y: number } | null => {
    let page = Math.floor(y / sheet.height);
    let local = y - page * sheet.height;
    if (local + height > last && local > sheet.margin) {
      page += 1;
      local = sheet.margin;
    }
    if (page >= limits.pages) {
      more = true;
      return null;
    }
    pages = Math.max(pages, page + 1);
    return { page, y: local };
  };

  const setTable = (
    table: Extract<Block, { kind: 'table' }>,
    left: number,
    width: number,
    top: number,
    part: Part = 'table',
  ): number => {
    let y = top + 4;
    for (const row of table.rows) {
      if (more) break;
      const shares = row.map((_, index) => table.widths[index] || 1);
      const total = shares.reduce((sum, share) => sum + share, 0);
      let start = 0;
      const ends = row.map((cell, index) => {
        const cellWidth = (shares[index] / total) * width;
        const x = table.rtl ? left + width - start - cellWidth : left + start;
        start += cellWidth;
        return setColumn(cell, x + 4, Math.max(cellWidth - 14, 20), y, part);
      });
      y = Math.max(y, ...ends) + 4;
    }
    return y;
  };

  const setText = (
    block: Extract<Block, { kind: 'text' }>,
    left: number,
    width: number,
    top: number,
    part?: Part,
  ): number => {
    const runs = take(block.runs);
    const indent = block.bullet ? 13 : 0;
    const tallest = tallestOf(runs);
    const leading = tallest * 1.38;
    let y = top + (block.before ?? 0);
    if (!runs.some((run) => run.text.trim())) return y + leading * 0.6;

    for (const [index, line] of breakLines({ ...block, runs }, width - indent, measure).entries()) {
      const place = fit(y, leading);
      if (!place) break;
      const slack = width - indent - line.width;
      const shift = block.align === 'center' ? slack / 2 : block.align === 'end' ? slack : 0;
      if (block.bullet && index === 0) {
        const x = block.rtl ? left + width - 6 : left + 3;
        bullets.push({ page: place.page, x, y: place.y + leading * 0.5, width: 3, height: 3 });
      }
      for (const piece of line.pieces) {
        const start = indent + shift + piece.start;
        items.push({
          text: piece.text,
          page: place.page,
          x: block.rtl ? left + width - start - piece.width : left + start,
          y: place.y + (leading - piece.run.size) / 2,
          width: piece.width,
          height: piece.run.size,
          size: piece.run.size,
          font: piece.run.bold ? 'bold' : 'regular',
          rtl: piece.rtl,
          ...(part ? { part } : {}),
        });
      }
      y = place.page * sheet.height + place.y + leading;
    }
    return y;
  };

  setColumn(blocks, sheet.margin, sheet.width - sheet.margin * 2, sheet.margin);
  return {
    source: {
      format,
      pages: Array.from({ length: pages }, () => ({ width: sheet.width, height: sheet.height })),
      items,
      pictures,
    },
    bullets,
    more,
  };
}

interface Piece {
  readonly text: string;
  readonly start: number;
  readonly width: number;
  readonly run: Run;
  /** Which side its punctuation hangs on. */
  readonly rtl: boolean;
}

interface Line {
  pieces: Piece[];
  /** Where the last word ends. */
  width: number;
}

/** A word as it is written, which can be in more than one type. The space is what stands before it. */
interface Unit {
  readonly parts: { readonly text: string; readonly run: Run; readonly width: number }[];
  space: number;
}

function breakLines(block: Extract<Block, { kind: 'text' }>, width: number, measure: Measure): Line[] {
  const lines: Line[] = [];
  // The least that a tab has to leave for two words to be seen as two.
  const gap = tallestOf(block.runs) * 0.8;
  // The same widths added in another order differ by a hair, and that is no reason to break a line.
  const edge = width + 0.01;

  for (const row of unitsOf(block.runs, measure)) {
    let line: Line = { pieces: [], width: 0 };
    lines.push(line);
    let pen = 0;

    row.forEach((group, index) => {
      if (index > 0) {
        const total = group.reduce((sum, unit, at) => sum + (at ? unit.space : 0) + widthOf(unit), 0);
        const ends = block.endStop !== undefined && index === row.length - 1 && group.length > 0;
        const stop = ends ? Math.min(block.endStop, width) - total : (Math.floor(pen / tabStop) + 1) * tabStop;
        const free = line.width ? line.width + gap : 0;
        pen = Math.max(stop, free, 0);
        // What is set to the right stays together. Everything else wraps word by word, as below.
        if (ends && line.width && pen + total > edge) {
          lines.push((line = { pieces: [], width: 0 }));
          pen = Math.max(stop, 0);
        }
      }
      group.forEach((unit, at) => {
        const space = at ? unit.space : 0;
        if (line.width && pen + space + widthOf(unit) > edge) {
          lines.push((line = { pieces: [], width: 0 }));
          pen = 0;
        } else pen += space;
        for (const { text, run, width: wide } of unit.parts) {
          line.pieces.push({ text, start: pen, width: wide, run, rtl: block.rtl });
          pen += wide;
        }
        line.width = pen;
      });
    });
  }
  for (const line of lines) line.pieces = inOwnDirection(line.pieces, block.rtl);
  return lines;
}

/** Words of the other script that stand together, and numbers after them, are read their own way, so they change places. */
function inOwnDirection(pieces: readonly Piece[], rtl: boolean): Piece[] {
  const [own, other] = rtl ? [hasArabicLetter, hasLatinLetter] : [hasLatinLetter, hasArabicLetter];
  const result = [...pieces];
  for (let first = 0; first < pieces.length; first += 1) {
    if (!other(pieces[first].text) || own(pieces[first].text)) continue;
    let last = first;
    for (let next = first + 1; next < pieces.length; next += 1) {
      const { text, start, run } = pieces[next];
      const before = pieces[next - 1];
      if (own(text) || start - before.start - before.width > run.size * 1.5) break;
      if (other(text) || (last === next - 1 && /^[(+]?\d/.test(text))) last = next;
    }
    const [from, to] = [pieces[first].start, pieces[last].start + pieces[last].width];
    for (let index = first; index <= last; index += 1) {
      const piece = pieces[index];
      result[index] = { ...piece, start: from + to - piece.start - piece.width, rtl: index === last ? rtl : !rtl };
    }
    first = last;
  }
  return result;
}

const tabStop = 36;
const tallestOf = (runs: readonly Run[]) => runs.reduce((most, run) => Math.max(most, run.size), 1);
const widthOf = (unit: Unit) => unit.parts.reduce((sum, part) => sum + part.width, 0);

/** The words of a paragraph, by line as the file breaks it, and inside a line by tab. */
function unitsOf(runs: readonly Run[], measure: Measure): Unit[][][] {
  const rows: Unit[][][] = [[[]]];
  let open: Unit | null = null;
  let space = 0;
  for (const run of runs) {
    for (const [text] of run.text.matchAll(/\n|\t|[^\S\n\t]+|\S+/gu)) {
      const row = rows.at(-1)!;
      if (/\S/u.test(text)) {
        if (!open) row.at(-1)!.push((open = { parts: [], space }));
        open.parts.push({ text, run, width: measure(text, run.size, run.bold) });
        continue;
      }
      if (text === '\n') rows.push([[]]);
      else if (text === '\t') row.push([]);
      space = text === '\n' || text === '\t' ? 0 : (open ? 0 : space) + measure(text, run.size, run.bold);
      open = null;
    }
  }
  return rows;
}
