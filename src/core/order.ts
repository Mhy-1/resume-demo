import { hasArabicLetter, hasLatinLetter, letters } from './text';
import { middle, right } from './types';
import type { Word } from './types';

/** Words that share a line and belong to the same column. */
export interface Row {
  readonly words: readonly Word[];
  readonly column: number;
  readonly page: number;
}

/** A place where the next stored word is not the next word on the page. */
export interface Break {
  readonly from: Word;
  readonly to: Word;
}

/**
 * The order a person reads the page in: down the first column, then down the next one, line by line.
 *
 * A page can be read in more than one sensible way: sidebar first or last, a short list of dates as
 * its own column or line by line. Where that is so, the file gets the benefit of the doubt and the
 * reading closest to the stored order wins. A break is therefore never a matter of taste.
 */
export function readRows(words: readonly Word[], rtl: boolean): Row[] {
  let column = -1;
  const pages = [...new Set(words.map((word) => word.page))].sort((a, b) => a - b);
  return pages.flatMap((page) => {
    const here = words.filter((word) => word.page === page);
    return readRegion(here, rtl).flatMap(({ lines }) => {
      column += 1;
      return lines.map((line): Row => ({ words: line, column, page }));
    });
  });
}

export function breaksBetween(stored: readonly Word[], seen: readonly Word[]): Break[] {
  const place = new Map(seen.map((word, index) => [word.id, index]));
  const breaks: Break[] = [];
  for (let index = 1; index < stored.length; index += 1) {
    const from = stored[index - 1];
    const to = stored[index];
    if (place.get(to.id) !== place.get(from.id)! + 1) breaks.push({ from, to });
  }
  return breaks;
}

interface Block {
  readonly lines: Word[][];
}

function readRegion(words: readonly Word[], rtl: boolean): Block[] {
  if (!words.length) return [];
  const lines = toLines(words, rtl);
  const split = widestSplit(lines, rtl);
  if (!split) return [{ lines }];

  const { from, to, first, second } = split;
  const above = readRegion(lines.slice(0, from).flat(), rtl);
  const below = readRegion(lines.slice(to).flat(), rtl);
  const a = readRegion(first, rtl);
  const b = readRegion(second, rtl);
  const across: Block = { lines: lines.slice(from, to) };
  const readings = [
    [...a, ...b],
    [...b, ...a],
  ];
  if (!standsAlone(first, second)) readings.unshift([across]);

  const reading = closest(readings, (blocks) => blocks.flatMap((block) => block.lines.flat()));
  if (reading[0] !== across) return [...above, ...reading, ...below];

  // Read straight across, there is no column here: what is above and below belongs to the same block.
  const [before, after] = [above, below].map((blocks) => (blocks.length === 1 ? blocks[0].lines : []));
  return [
    ...(above.length > 1 ? above : []),
    { lines: [...before, ...across.lines, ...after] },
    ...(below.length > 1 ? below : []),
  ];
}

/** The reading that agrees best with the stored order. Between equals, the first. */
function closest<T>(readings: readonly T[], wordsOf: (reading: T) => readonly Word[]): T {
  const cost = (reading: T) =>
    wordsOf(reading).filter((word, index, all) => index > 0 && word.id !== all[index - 1].id + 1).length;
  return readings.reduce((best, reading) => (cost(reading) < cost(best) ? reading : best));
}

function toLines(words: readonly Word[], rtl: boolean): Word[][] {
  const lines: Word[][] = [];
  for (const word of [...words].sort((a, b) => middle(a) - middle(b))) {
    const line = lines.at(-1);
    const level = line && line.reduce((sum, other) => sum + middle(other), 0) / line.length;
    const height = line && Math.min(word.size, line[0].size);
    if (line && Math.abs(middle(word) - level!) < height! * 0.45) line.push(word);
    else lines.push([word]);
  }
  return lines.map((line) => {
    const readings = [alongLine(line, rtl)];
    if (canStartAtEitherSide(line)) readings.push(alongLine(line, !rtl));
    return closest(readings, (words) => words);
  });
}

/**
 * A line in both scripts, such as "SQL و Python". Not one whose Arabic is stored back to front: there
 * the wrong side would agree with the stored order, which is the very thing that is wrong with it.
 */
const canStartAtEitherSide = (line: readonly Word[]) =>
  line.some((word) => hasLatinLetter(word.stored)) &&
  line.some((word) => hasArabicLetter(word.stored)) &&
  line.every((word) => letters(word.stored) === word.seen);

/** Left to right or right to left, with runs of the other script kept in their own direction. */
function alongLine(line: readonly Word[], rtl: boolean): Word[] {
  const ordered = [...line].sort((a, b) => (rtl ? right(b) - right(a) : a.x - b.x));
  const against = (word: Word) => (rtl ? hasLatinLetter(word.stored) && !hasArabicLetter(word.stored) : word.rtl);
  const neutral = (word: Word) => !hasLatinLetter(word.stored) && !hasArabicLetter(word.stored);

  for (let start = 0; start < ordered.length; start += 1) {
    if (!against(ordered[start])) continue;
    let end = start + 1;
    for (let next = end; next < ordered.length && near(ordered[next - 1], ordered[next]); next += 1) {
      if (against(ordered[next])) end = next + 1;
      else if (!neutral(ordered[next])) break;
    }
    ordered.splice(start, end - start, ...ordered.slice(start, end).reverse());
    start = end;
  }
  return ordered;
}

const near = (a: Word, b: Word) => Math.max(b.x - right(a), a.x - right(b)) < a.size * 1.5;

interface Split {
  readonly from: number;
  readonly to: number;
  readonly first: Word[];
  readonly second: Word[];
}

/** The gutter that the most lines respect, with text on both sides of it. */
function widestSplit(lines: readonly Word[][], rtl: boolean): Split | null {
  const words = lines.flat();
  const sizes = words.map((word) => word.size).sort((a, b) => a - b);
  const gutter = Math.max(7, sizes[sizes.length >> 1] * 0.8);
  const edges = new Set(words.map((word) => Math.round(word.x)));
  let best: (Split & { score: number }) | null = null;

  for (const edge of edges) {
    const clear = (line: readonly Word[]) => isClear(line, edge, gutter);
    for (let from = 0; from < lines.length; from += 1) {
      if (!clear(lines[from])) continue;
      let to = from;
      while (to < lines.length && clear(lines[to])) to += 1;

      const run = lines.slice(from, to);
      const left = run.map((line) => line.filter((word) => word.x < edge - 0.5)).filter((side) => side.length);
      const rest = run.map((line) => line.filter((word) => word.x >= edge - 0.5)).filter((side) => side.length);
      const score = Math.min(left.length, flush(rtl ? left : rest)) * run.length;
      if (left.length > 1 && rest.length > 1 && left.length + rest.length > 4 && score > (best?.score ?? 0)) {
        const sides = [left.flat(), rest.flat()];
        const [first, second] = rtl ? sides.reverse() : sides;
        best = { from, to, first, second, score };
      }
      from = to;
    }
  }
  return best;
}

/**
 * Whether a line keeps the gutter free. In large type the space between two words can be wider than
 * a gutter, and it is not one: the space has to be wide for the words beside it as well.
 */
function isClear(line: readonly Word[], edge: number, gutter: number): boolean {
  let before: Word | undefined;
  let after: Word | undefined;
  for (const word of line) {
    if (word.x >= edge - 0.5) after = !after || word.x < after.x ? word : after;
    else if (right(word) <= edge - gutter) before = !before || right(word) > right(before) ? word : before;
    else return false;
  }
  return !before || !after || after.x - right(before) > Math.min(before.size, after.size) * 0.7;
}

/** How many lines begin, or end, at the same place. A column has an edge that the eye can follow. */
function flush(lines: readonly (readonly Word[])[]): number {
  const most = (edges: number[]) =>
    Math.max(...edges.map((edge) => edges.filter((other) => Math.abs(other - edge) < 2).length));
  return Math.max(
    most(lines.map((line) => Math.min(...line.map((word) => word.x)))),
    most(lines.map((line) => Math.max(...line.map(right)))),
  );
}

/**
 * Is the second side a column of its own, or the end of the lines beside it, like dates set to the
 * right? It is a column when it has its own rhythm: lines of its own, or a heading.
 */
function standsAlone(first: readonly Word[], second: readonly Word[]): boolean {
  const lines = toLines(second, false);
  const alone = lines.filter(
    (line) => !first.some((word) => Math.abs(middle(word) - middle(line[0])) < word.size * 0.3),
  );
  if (alone.length >= lines.length * 0.34) return true;

  const body = Math.min(...second.map((word) => word.size));
  const headings = lines.filter((line) => line.every((word) => word.size > body * 1.15));
  return headings.length > 0 && headings.length < lines.length;
}
