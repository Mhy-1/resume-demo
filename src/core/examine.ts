import { recognise } from './facts';
import type { Fact } from './facts';
import { breaksBetween, isTurned, readRows } from './order';
import type { Break, Row } from './order';
import { findSpaced, joinSpaced } from './spaced';
import { isIcon, isLost, letters, readsRightToLeft } from './text';
import { around, bottom, right } from './types';
import type { Box, Picture, Source, Word } from './types';
import { isBackwards, toWords } from './words';

export type FindingKind =
  | 'empty'
  | 'backwards'
  | 'columns'
  | 'contact'
  | 'outside'
  | 'letters'
  | 'lost'
  | 'icons'
  | 'table'
  | 'picture'
  | 'order';

export interface Finding {
  readonly kind: FindingKind;
  /** What the count counts is fixed by the kind: jumps, words, headings, glyphs, pictures or lines. */
  readonly count: number;
  readonly page: number;
  readonly box: Box;
  readonly words: readonly Word[];
  /** What comes out at the worst place, with the words that do not belong there marked. */
  readonly passage: readonly { readonly text: string; readonly foreign: boolean }[];
  /** For 'contact': what is nowhere in the text although a picture sits beside the contact details. */
  readonly missing?: 'phone' | 'email';
}

export interface Report {
  readonly source: Source;
  readonly rtl: boolean;
  /** Every word of the file, in stored order. */
  readonly words: readonly Word[];
  /** The words a parser gets, in the order it gets them. */
  readonly received: readonly Word[];
  /** The lines of the page, in the order a person reads them. */
  readonly rows: readonly Row[];
  /** Whether some of the page stands in columns side by side. */
  readonly columns: boolean;
  /** Everywhere the two orders disagree. */
  readonly breaks: readonly (Break & { readonly cause: 'columns' | 'backwards' | 'order' })[];
  /** What is recognised in the stored order, and what is there to recognise on the page. */
  readonly recognised: readonly Fact[];
  readonly present: readonly Fact[];
  readonly findings: readonly Finding[];
}

/** Parts of a Word file that are stored away from its body. Many parsers never open them. */
const outside = new Set(['header', 'footer', 'textbox']);

export function examine(source: Source): Report {
  const words = toWords(source.items);
  const received = words.filter((word) => !word.part || !outside.has(word.part));
  const rtl = readsRightToLeft(words.map((word) => word.seen));
  const rows = readRows(words, rtl);
  const seen = rows.flatMap((row) => row.words);
  const spaced = findSpaced(received);
  const ids = new Set(received.map((word) => word.id));

  const beside = besideOthers(rows);
  const reachable = seen.filter((word) => ids.has(word.id));
  const breaks = causesOf(breaksBetween(received, reachable), rows, beside);
  const recognised = recognise(received, (word) => letters(word.stored));
  const present = recognise(joinSpaced(seen, spaced), (word) => word.seen);

  const report = { source, rtl, words, received, rows, columns: beside.size > 0, breaks, recognised, present };
  return { ...report, findings: findingsOf(report, spaced) };
}

/** Columns that have another column beside them, as opposed to blocks stacked on one another. */
function besideOthers(rows: readonly Row[]): Set<number> {
  const blocks = [...new Set(rows.map((row) => row.column))].map((column) => {
    const own = rows.filter((row) => row.column === column);
    return { column, page: own[0].page, ...around(own.flatMap((row) => row.words)) };
  });
  const beside = (a: (typeof blocks)[number], b: (typeof blocks)[number]) =>
    a.page === b.page && Math.min(bottom(a), bottom(b)) > Math.max(a.y, b.y) && (right(a) <= b.x || right(b) <= a.x);
  return new Set(blocks.filter((block) => blocks.some((other) => beside(block, other))).map((block) => block.column));
}

function causesOf(breaks: readonly Break[], rows: readonly Row[], beside: ReadonlySet<number>): Report['breaks'] {
  const rowOf = new Map(rows.flatMap((row) => row.words.map((word) => [word.id, row] as const)));
  const pages = new Set(rows.map((row) => row.page));
  const turnedPages = new Set(
    [...pages].filter((page) => isTurned(rows.filter((row) => row.page === page).flatMap((row) => row.words))),
  );
  // A line of numbers cannot show that it is backwards. On such a page, a jump inside it does.
  const turnedRows = new Set(rows.filter((row) => row.words.some(isBackwards)));
  for (const { from, to } of breaks) {
    const row = rowOf.get(from.id)!;
    if (row === rowOf.get(to.id) && turnedPages.has(row.page)) turnedRows.add(row);
  }
  return breaks.map((jump) => {
    const from = rowOf.get(jump.from.id)!;
    const to = rowOf.get(jump.to.id)!;
    const crosses =
      from.page === to.page && from.column !== to.column && (beside.has(from.column) || beside.has(to.column));
    if (crosses) return { ...jump, cause: 'columns' };
    return { ...jump, cause: turnedRows.has(from) || turnedRows.has(to) ? 'backwards' : 'order' };
  });
}

function findingsOf(report: Omit<Report, 'findings'>, spaced: ReturnType<typeof findSpaced>): Finding[] {
  const { source, received, words, rows, breaks, present } = report;
  if (!words.length) {
    const page = { x: 0, y: 0, ...source.pages[0] };
    return [{ kind: 'empty', count: 0, page: 0, box: page, words: [], passage: [] }];
  }

  const findings: Finding[] = [];
  const add = (kind: FindingKind, count: number, found: readonly Word[], extra: Partial<Finding> = {}) => {
    if (!count) return;
    const focus = extra.box ? [] : near(found);
    findings.push({
      kind,
      count,
      words: found,
      page: focus[0]?.page ?? 0,
      box: focus.length ? around(focus) : { x: 0, y: 0, width: 0, height: 0 },
      passage: [],
      ...extra,
    });
  };

  const backwards = received.filter(isBackwards);
  if (backwards.length) {
    const row = rows.reduce((best, line) => (tallness(line) > tallness(best) ? line : best));
    const order = received.filter((word) => row.words.includes(word));
    add('backwards', backwards.length, backwards, {
      page: row.page,
      box: around(row.words),
      passage: [{ text: order.map((word) => letters(word.stored)).join(' '), foreign: true }],
    });
  }

  const crossings = breaks.filter((jump) => jump.cause === 'columns');
  const crossed = crossings.flatMap(({ from, to }) => [from, to]);
  add('columns', crossings.length, crossed, (crossings.length && interrupted(report)) || {});

  const missing = (['phone', 'email'] as const).find((kind) => !present.some((fact) => fact.kind === kind));
  const pictures = source.pictures.filter((picture) => couldHoldWords(picture, source));
  const suspect =
    missing &&
    pictures.reduce<Picture | undefined>(
      (best, picture) => (!best || rank(picture) < rank(best) ? picture : best),
      undefined,
    );
  if (suspect) add('contact', 1, [], { missing, box: suspect, page: suspect.page });

  const away = words.filter((word) => word.part && outside.has(word.part));
  add('outside', away.length, away, { passage: quote(away) });

  if (spaced.length) {
    const letterRuns = spaced.flatMap((run) => run.letters);
    add('letters', spaced.length, letterRuns, {
      page: spaced[0].letters[0].page,
      box: around(spaced[0].letters),
      passage: [{ text: spaced[0].letters.map((letter) => letter.stored).join(' '), foreign: true }],
    });
  }

  const lost = received.filter((word) => !isIcon(word.stored) && [...word.stored].some(isLost));
  add('lost', lost.flatMap((word) => [...word.stored]).filter(isLost).length, lost, {
    passage: quote(lost.slice(0, 4)),
  });

  const icons = received.filter((word) => isIcon(word.stored));
  const glyphs = icons.flatMap((word) => [...word.stored]);
  add('icons', glyphs.length, icons);

  const table = received.filter((word) => word.part === 'table');
  add('table', table.length, table);

  const rest = pictures.filter((picture) => picture !== suspect);
  if (rest.length) add('picture', rest.length, [], { box: rest[0], page: rest[0].page });

  const displaced = displacedRows(report);
  add(
    'order',
    displaced.length,
    displaced.flatMap((row) => row.words),
    {
      passage: [{ text: displaced[0]?.words.map((word) => word.seen).join(' ') ?? '', foreign: true }],
    },
  );

  return findings;
}

/**
 * The fewest lines that would have to move for the rest to be in order. One moved line makes three
 * jumps: before it, after it, and where it is missing. Lines of crossed columns are not counted
 * here, they have a finding of their own.
 */
function displacedRows({ received, rows, breaks }: Omit<Report, 'findings'>): Row[] {
  const loose = breaks.filter((jump) => jump.cause === 'order');
  if (!loose.length) return [];
  const beside = besideOthers(rows);
  const rowOf = new Map(rows.flatMap((row, index) => row.words.map((word) => [word.id, index] as const)));
  // Columns side by side are each in order or not. Everything else is one flow down the page.
  const flowOf = (row: number) => (beside.has(rows[row].column) ? rows[row].column : -1);

  const flows = new Map<number, number[]>();
  for (const word of received) {
    const row = rowOf.get(word.id)!;
    const flow = flows.get(flowOf(row)) ?? [];
    if (flow.at(-1) !== row) flow.push(row);
    flows.set(flowOf(row), flow);
  }

  const moved = new Set<number>();
  for (const flow of flows.values()) {
    const kept = longestRise(flow);
    flow.forEach((row, index) => !kept.has(index) && moved.add(row));
  }
  // The words of a line can be out of order while the lines are not.
  for (const { from, to } of loose) if (rowOf.get(from.id) === rowOf.get(to.id)) moved.add(rowOf.get(to.id)!);
  if (!moved.size) moved.add(rowOf.get(loose[0].to.id)!);
  return [...moved].sort((a, b) => a - b).map((row) => rows[row]);
}

/** The places of the longest rising sequence: the lines that can stay where they are. */
function longestRise(values: readonly number[]): Set<number> {
  const ends: number[] = [];
  const previous: number[] = [];
  values.forEach((value, index) => {
    let low = 0;
    let high = ends.length;
    while (low < high) {
      const half = (low + high) >> 1;
      if (values[ends[half]] < value) low = half + 1;
      else high = half;
    }
    previous[index] = low ? ends[low - 1] : -1;
    ends[low] = index;
  });
  const kept = new Set<number>();
  for (let index = ends.at(-1) ?? -1; index >= 0; index = previous[index]) kept.add(index);
  return kept;
}

const tallness = (row: Row) => (row.words.some(isBackwards) ? Math.max(...row.words.map((word) => word.size)) : 0);

const quote = (words: readonly Word[]) =>
  words.length ? [{ text: words.map((word) => word.stored).join(' '), foreign: true }] : [];

/** The words closest to the first one, so that a finding points at a place and not at half the page. */
function near(words: readonly Word[]): Word[] {
  const [first] = words;
  if (!first) return [];
  return words.filter((word) => word.page === first.page && Math.abs(word.y - first.y) < first.size * 3);
}

/** Not a rule, a dot or a page background. */
function couldHoldWords(picture: Picture, source: Source): boolean {
  const page = source.pages[picture.page];
  const share = (picture.width * picture.height) / (page.width * page.height);
  return picture.width >= 24 && picture.height >= 8 && share < 0.6;
}

/** Contact details live near the top, and a line of them is wider than it is tall. */
const rank = (picture: Picture) => picture.page * 1e4 + picture.y + (picture.width > picture.height * 2 ? 0 : 1e3);

/**
 * The clearest crossing: a line that stops in the middle of a sentence, a line of the other column,
 * then the rest of the sentence. Intruders made of a few plain words are the easiest to see.
 */
function interrupted({ received, rows }: Omit<Report, 'findings'>): Partial<Finding> | null {
  const rowOf = new Map(rows.flatMap((row, index) => row.words.map((word) => [word.id, index] as const)));
  const visits: { row: number; words: Word[] }[] = [];
  for (const word of received) {
    const row = rowOf.get(word.id)!;
    if (visits.at(-1)?.row === row) visits.at(-1)!.words.push(word);
    else visits.push({ row, words: [word] });
  }
  const inOrder = ({ row, words }: (typeof visits)[number]) => rows[row].words.filter((word) => words.includes(word));

  let best: { score: number; before: Word[]; between: Word[]; after: Word[] } | null = null;
  for (let index = 1; index < visits.length - 1; index += 1) {
    const [a, b, c] = visits.slice(index - 1, index + 2);
    if (rows[a.row].column !== rows[c.row].column || rows[b.row].column === rows[a.row].column || c.row !== a.row + 1)
      continue;
    const [before, between, after] = [inOrder(a), inOrder(b), inOrder(c)];
    const open = !/[.!?:؟]$/u.test(before.at(-1)!.seen) && before[0].size === after[0].size;
    const plain = between.filter((word) => /\p{L}{3}/u.test(word.seen)).length;
    const score =
      (open ? 40 : 0) +
      Math.min(before.length, 8) +
      Math.min(plain, 4) * 4 -
      Math.max(0, between.length - 5) * 3 -
      (between.length - plain) * 6 -
      [...before, ...after].filter((word) => isIcon(word.stored)).length * 20;
    if (!best || score > best.score) best = { score, before, between, after };
  }
  if (!best) return null;

  const text = (words: readonly Word[]) => words.map((word) => word.seen).join(' ');
  const { before, between, after } = best;
  return {
    page: before[0].page,
    box: around([...before, ...between, ...after]),
    passage: [
      { text: text(before), foreign: false },
      { text: text(between), foreign: true },
      { text: text(after), foreign: false },
    ],
  };
}
