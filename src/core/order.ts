import { isDash, isNumber, isWestern, orderOfRow } from './numbers';
import { hasArabicLetter, hasLatinLetter } from './text';
import { middle, right } from './types';
import type { Word } from './types';
import { isBackwards } from './words';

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

interface Page {
  readonly rtl: boolean;
  /** Its Arabic is stored back to front. The order of such a file proves nothing about how a line is read. */
  readonly turned: boolean;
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
    return readRegion(here, { rtl, turned: isTurned(here) }).flatMap(({ lines }) => {
      column += 1;
      return lines.map((line): Row => ({ words: line, column, page }));
    });
  });
}

/** Whether most of the Arabic among these words is stored back to front. */
export function isTurned(words: readonly Word[]): boolean {
  const arabic = words.filter((word) => word.rtl && word.seen.length > 1);
  return arabic.filter(isBackwards).length * 2 > arabic.length;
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

function readRegion(words: readonly Word[], page: Page): Block[] {
  if (!words.length) return [];
  const lines = toLines(words, page);
  const split = widestSplit(lines, page.rtl);
  if (!split) return [{ lines }];

  const { from, to, first, second } = split;
  const above = readRegion(lines.slice(0, from).flat(), page);
  const below = readRegion(lines.slice(to).flat(), page);
  const a = readRegion(first, page);
  const b = readRegion(second, page);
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

function toLines(words: readonly Word[], page: Page): Word[][] {
  const lines: Word[][] = [];
  for (const word of [...words].sort((a, b) => middle(a) - middle(b))) {
    const line = lines.at(-1);
    const level = line && line.reduce((sum, other) => sum + middle(other), 0) / line.length;
    const height = line && Math.min(word.size, line[0].size);
    if (line && Math.abs(middle(word) - level!) < height! * 0.45) line.push(word);
    else lines.push([word]);
  }
  return lines.map((line) => readLine(line, page));
}

const isArabic = (word: Word) => hasArabicLetter(word.stored);
const isLatin = (word: Word) => hasLatinLetter(word.stored) && !isArabic(word);

/**
 * A line is read from the side of its page. Where it has letters of the other script it may have been
 * written from the other side, which the stored order can tell, unless the file stores text back to front.
 */
function readLine(line: readonly Word[], page: Page): Word[] {
  const turned = page.turned || line.some(isBackwards);
  const sides = !turned && line.some(page.rtl ? isLatin : isArabic) ? [page.rtl, !page.rtl] : [page.rtl];
  return closest(
    sides.map((rtl) => fromSide(line, rtl, turned)),
    (words) => words,
  );
}

/**
 * Reads a line from the right or from the left. Words that run against that side stay together and
 * keep their own direction: "Adobe Photoshop" in an Arabic line, and also a telephone number.
 */
function fromSide(line: readonly Word[], rtl: boolean, turned: boolean): Word[] {
  const shown = [...line].sort((a, b) => a.x - b.x);
  if (rtl && turned) return byWriting(shown).reverse().flat();
  const against = rtl ? isLatin : isArabic;
  const groups: Word[][] = [];
  shown.forEach((word, index) => {
    if (index > 0 && staysWith(shown, index, rtl, turned)) groups.at(-1)!.push(word);
    else groups.push([word]);
  });
  if (rtl) return groups.reverse().flat();
  // Numbers alone never run to the left on a page that is read to the right.
  return groups.flatMap((group) => (group.some(against) ? group.reverse() : group));
}

/** Whether a word belongs to the group of the word on its left, which runs against the side of the line. */
function staysWith(shown: readonly Word[], index: number, rtl: boolean, turned: boolean): boolean {
  const [against, along] = rtl ? [isLatin, isArabic] : [isArabic, isLatin];
  const [left, word] = [shown[index - 1], shown[index]];
  if (along(left) || along(word) || !near(left, word)) return false;
  if (against(left) && against(word)) return true;

  // Numbers and signs have no direction of their own. The order they are stored in tells, if it can be trusted.
  const step = rtl ? word.id - left.id : left.id - word.id;
  if (!turned && Math.abs(step) === 1) return step === 1;

  // Otherwise as text is laid out: signs and numbers between two such words.
  let first = index - 1;
  while (first > 0 && !against(shown[first]) && !along(shown[first - 1]) && near(shown[first - 1], shown[first]))
    first -= 1;
  let last = index;
  while (
    last < shown.length - 1 &&
    !against(shown[last]) &&
    !along(shown[last + 1]) &&
    near(shown[last], shown[last + 1])
  )
    last += 1;
  return against(shown[first]) && against(shown[last]);
}

/**
 * The groups of a line that is read from the right, on a page whose stored order proves nothing: from
 * left to right, and in every group from left to right. A row of numbers is decided first, by itself.
 * It joins the English words beside it when it runs their way, and a sign only follows its neighbours.
 */
function byWriting(shown: readonly Word[]): Word[][] {
  const groups: Word[][] = [];
  let open: Word[] = [];
  let signs: Word[] = [];
  const close = () => {
    if (open.length) groups.push(open);
    groups.push(...signs.map((sign) => [sign]));
    [open, signs] = [[], []];
  };

  for (let index = 0; index < shown.length;) {
    const row = rowAt(shown, index);
    const part = row.length ? row : [shown[index]];
    index += part.length;
    const before = signs.at(-1) ?? open.at(-1);
    if (before && !near(before, part[0])) close();

    const next = shown[index];
    const besideEnglish = open.some(isLatin) || (next && isLatin(next) && near(part[part.length - 1], next));
    const runsRight =
      row.length > 1 ? (orderOfRow(row).fromLeft ?? besideEnglish) : row.length ? isWestern(row[0]) : isLatin(part[0]);
    if (runsRight) {
      const joins = open.length > 0 && (isLatin(part[0]) || open.some(isLatin));
      if (!joins) close();
      open.push(...signs, ...part);
      signs = [];
    } else if (!row.length && !isArabic(part[0])) {
      signs.push(part[0]);
    } else {
      close();
      groups.push(...part.map((word) => [word]));
    }
  }
  close();
  return groups;
}

/** The numbers that stand together from here on, with the dashes between them. */
function rowAt(shown: readonly Word[], start: number): readonly Word[] {
  if (!isNumber(shown[start])) return [];
  let end = start + 1;
  while (end < shown.length && near(shown[end - 1], shown[end])) {
    const next = shown[end + 1];
    if (isNumber(shown[end])) end += 1;
    else if (isDash(shown[end]) && next && isNumber(next) && near(shown[end], next)) end += 2;
    else break;
  }
  return shown.slice(start, end);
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
  const lines = toLines(second, { rtl: false, turned: false });
  const alone = lines.filter(
    (line) => !first.some((word) => Math.abs(middle(word) - middle(line[0])) < word.size * 0.3),
  );
  if (alone.length >= lines.length * 0.34) return true;

  const body = Math.min(...second.map((word) => word.size));
  const headings = lines.filter((line) => line.every((word) => word.size > body * 1.15));
  return headings.length > 0 && headings.length < lines.length;
}
