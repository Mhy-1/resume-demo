import type { Report } from './examine';
import { hasArabicLetter } from './text';
import { around, bottom, middle, right } from './types';
import type { Box, Word } from './types';

export interface Stitch {
  /** SVG path data in page points. */
  readonly d: string;
  /** The next stored word is not the next word on the page. */
  readonly broken: boolean;
}

/** Words that are stored one after the other and sit side by side. */
interface Stretch extends Box {
  readonly words: readonly Word[];
  readonly column: Box;
  /** Which way the stored order runs along the line: 1 to the right, -1 to the left. */
  readonly way: 1 | -1;
}

/**
 * The reading order drawn as one thread through the page, in stored order. It runs between the
 * lines and never over a word, so that a jump can be followed with the eye.
 */
export function threadThrough(report: Report, page: number): Stitch[] {
  const stretches = stretchesOf(report, page);
  const broken = new Set(report.breaks.map((jump) => jump.to.id));
  const words = report.words.filter((word) => word.page === page);

  return stretches.flatMap((stretch, index) => {
    const against =
      stretch.words.slice(1).some((word) => broken.has(word.id)) || (stretch.way === 1 && stretch.words[0].rtl);
    const own = against ? [{ d: wrongWay(stretch), broken: true }] : [];
    const next = stretches[index + 1];
    return next ? [...own, { d: join(stretch, next, words), broken: broken.has(next.words[0].id) }] : own;
  });
}

function stretchesOf(report: Report, page: number): Stretch[] {
  const rowOf = new Map(report.rows.flatMap((row) => row.words.map((word) => [word.id, row] as const)));
  const columns = new Map<number, Box>();
  for (const { column } of report.rows) {
    if (!columns.has(column))
      columns.set(column, around(report.rows.filter((row) => row.column === column).flatMap((row) => row.words)));
  }

  const groups: Word[][] = [];
  for (const word of report.received.filter((item) => item.page === page)) {
    const last = groups.at(-1)?.at(-1);
    const gap = last ? Math.max(word.x - right(last), last.x - right(word)) : Infinity;
    if (last && rowOf.get(last.id) === rowOf.get(word.id) && gap < word.size * 2.2) groups.at(-1)!.push(word);
    else groups.push([word]);
  }
  return groups.map((words) => {
    const [first, last] = [words[0], words.at(-1)!];
    const turned = first.stored !== first.seen;
    const way = first === last ? (hasArabicLetter(first.stored) && !turned ? -1 : 1) : last.x > first.x ? 1 : -1;
    return { ...around(words), words, way, column: columns.get(rowOf.get(first.id)!.column)! };
  });
}

/** A line under the words with a head on it, for text that is stored against its reading direction. */
function wrongWay(stretch: Stretch): string {
  const y = bottom(stretch) + 1.6;
  const [from, to] = stretch.way === 1 ? [stretch.x, right(stretch)] : [right(stretch), stretch.x];
  return `M${n(from)} ${n(y)}H${n(to)}m${-3 * stretch.way} -2.2l${3 * stretch.way} 2.2l${-3 * stretch.way} 2.2`;
}

const clear = 2.5;

function join(a: Stretch, b: Stretch, words: readonly Word[]): string {
  if (a.way !== b.way) return bend(a, b);
  // A page read to the left is the same drawing in a mirror, so the rest is written for one direction.
  const flip = <T extends Box>(box: T): Box => (a.way === 1 ? box : { ...box, x: -right(box) });
  const [from, to, columnA, columnB] = [flip(a), flip(b), flip(a.column), flip(b.column)];
  const [exit, entry] = [right(from) + clear, to.x - clear];
  const under = bottom(a) + 1.4;
  const pen = new Pen(a.way, exit, middle(a));

  if (entry > exit) {
    const start = Math.max(exit, Math.min(Math.max(right(columnA) + 4, entry - 56), entry - 12));
    const others = words.filter((word) => !a.words.includes(word) && !b.words.includes(word)).map(flip);
    const blocked = others.some(
      (word) => right(word) > exit && word.x < start && Math.abs(middle(word) - middle(a)) < word.height * 0.6,
    );
    if (blocked) pen.hook(under, 1);
    return pen.across(start).glide(entry, middle(b)).d;
  }
  if (columnA.x <= right(columnB)) {
    return pen
      .hook(Math.max(under, Math.min(b.y - 0.4, (bottom(a) + b.y) / 2)), 1)
      .across(entry)
      .hook(middle(b), -1).d;
  }
  // Out under the line just read, over the gutter, and in above the next line.
  return pen
    .hook(under, 1)
    .across(columnA.x - 3)
    .glide(right(columnB) + 3, b.y - 0.4)
    .across(entry)
    .hook(middle(b), -1).d;
}

/** Writes path data, mirrored where the text is read to the left. */
class Pen {
  d: string;

  constructor(
    private readonly way: 1 | -1,
    private x: number,
    private y: number,
  ) {
    this.d = `M${this.at(x, y)}`;
  }

  across(x: number): this {
    this.x = x;
    this.d += `H${n(x * this.way)}`;
    return this;
  }

  glide(x: number, y: number): this {
    const half = (this.x + x) / 2;
    this.d += `C${this.at(half, this.y)} ${this.at(half, y)} ${this.at(x, y)}`;
    [this.x, this.y] = [x, y];
    return this;
  }

  /** A half turn to another height that ends where it began. */
  hook(y: number, out: 1 | -1): this {
    const half = (y - this.y) / 2;
    const reach = 4 * out;
    this.d += `q${this.at(reach, 0)} ${this.at(reach, half)}q${this.at(0, half)} ${this.at(-reach, half)}`;
    this.y = y;
    return this;
  }

  private at(x: number, y: number): string {
    return `${n(x * this.way)} ${n(y)}`;
  }
}

/** Between a line read to the right and a line read to the left. */
function bend(a: Stretch, b: Stretch): string {
  const from = a.way === 1 ? right(a) + clear : a.x - clear;
  const to = b.way === 1 ? b.x - clear : right(b) + clear;
  return `M${n(from)} ${n(middle(a))}C${n(from + 22 * a.way)} ${n(middle(a))} ${n(to - 22 * b.way)} ${n(middle(b))} ${n(to)} ${n(middle(b))}`;
}

const n = (value: number) => Math.round(value * 10) / 10;
