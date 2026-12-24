import { hasArabic, hasArabicLetter, hasLatinLetter, isIcon, isLost, isNumber, letters } from './text';
import { around, middle, right } from './types';
import type { Box, TextItem, Word } from './types';

interface Piece extends Box {
  readonly item: number;
  readonly text: string;
}

interface Cluster {
  readonly pieces: Piece[];
  readonly source: TextItem;
}

/**
 * Splits runs of text into words, and puts together words that a file stores in pieces.
 *
 * Nothing is invented and nothing is dropped: every visible character of the input is in exactly
 * one word, once. `stored` keeps the order of the file, `seen` the order on the page.
 */
export function toWords(items: readonly TextItem[]): Word[] {
  const clusters: Cluster[] = [];

  for (const [index, item] of items.entries()) {
    for (const piece of split(item, index)) {
      // A right-to-left run can touch a word that was started a few words ago, never one further away.
      const homes = clusters.slice(-4).filter((cluster) => touches(cluster, piece, item));
      if (!homes.length) {
        clusters.push({ pieces: [piece], source: item });
        continue;
      }
      // The piece can also be the letter that closes the gap between two halves.
      const [home, ...others] = homes;
      home.pieces.push(...others.flatMap((other) => other.pieces), piece);
      for (const other of others) clusters.splice(clusters.indexOf(other), 1);
    }
  }

  return clusters.map(({ pieces, source }, id) => {
    const stored = pieces.map((piece) => piece.text).join('');
    const rtl = hasArabicLetter(stored);
    // A mark that has neither a code nor a width of its own cannot be seen as a letter.
    const visible = pieces.filter((piece) => piece.width > 0 || ![...piece.text].every(isLost));
    return {
      id,
      ...around(pieces),
      page: source.page,
      stored,
      seen: letters(
        inSight(visible, hasArabic(stored))
          .map((piece) => piece.text)
          .join(''),
      ),
      size: source.size,
      font: source.font,
      rtl,
      ...(source.part ? { part: source.part } : {}),
    };
  });
}

/** Whether the letters are stored against the way they are read. Letter shapes and lost marks are other faults. */
export function isBackwards(word: Word): boolean {
  const plain = (text: string) => [...letters(text)].filter((letter) => !isLost(letter)).join('');
  return word.rtl && plain(word.stored) !== plain(word.seen);
}

function split(item: TextItem, index: number): Piece[] {
  const parts = item.text.match(/\s+|\S+/gu) ?? [];
  const scale = item.width / (advance(item.text) || 1);
  let x = item.x;
  const placed = new Map<number, Piece>();
  for (const part of leftToRight(parts, item.rtl)) {
    const text = parts[part];
    const width = advance(text) * scale;
    if (/\S/u.test(text)) placed.set(part, { item: index, text, x, y: item.y, width, height: item.height });
    x += width;
  }
  return [...placed.keys()].sort((a, b) => a - b).map((part) => placed.get(part)!);
}

/** A run is in logical order. On the page, parts in the other script keep their own direction. */
function leftToRight(parts: readonly string[], rtl: boolean): number[] {
  const order = parts.map((_, index) => index);
  const flip = (against: (text: string) => boolean) => {
    for (let start = 0; start < parts.length; start += 1) {
      if (!against(parts[start])) continue;
      let end = start + 1;
      for (let next = end; next < parts.length && !hasOther(parts[next], against); next += 1)
        if (against(parts[next])) end = next + 1;
      order.splice(start, end - start, ...order.slice(start, end).reverse());
      start = end;
    }
  };
  const isArabic = hasArabicLetter;
  const isLatin = (text: string) => hasLatinLetter(text) && !hasArabicLetter(text);
  flip(rtl ? isLatin : isArabic);
  return rtl ? order.reverse() : order;

  function hasOther(text: string, against: (text: string) => boolean) {
    return !against(text) && (isLatin(text) || isArabic(text));
  }
}

function touches({ pieces, source }: Cluster, piece: Piece, item: TextItem): boolean {
  if (source.page !== item.page || source.part !== item.part) return false;
  if (pieces.some((other) => other.item === piece.item)) return false;
  if (isIcon(pieces[0].text) !== isIcon(piece.text)) return false;

  const word = around(pieces);
  const size = Math.min(source.size, item.size);
  if (Math.max(source.size, item.size) > size * 1.6) return false;
  if (Math.abs(middle(word) - middle(piece)) > size * 0.35) return false;

  const gap = Math.max(piece.x - right(word), word.x - right(piece));
  return gap < size * 0.12 && gap > -size * 0.35;
}

function inSight(pieces: readonly Piece[], rtl: boolean): Piece[] {
  if (!rtl) return [...pieces].sort((a, b) => a.x - b.x);

  const ordered = [...pieces].sort((a, b) => right(b) - right(a));
  // Numbers run left to right even inside a right-to-left word.
  for (let start = 0; start < ordered.length; start += 1) {
    let end = start;
    while (end < ordered.length && isNumber(ordered[end].text)) end += 1;
    if (end - start > 1) ordered.splice(start, end - start, ...ordered.slice(start, end).reverse());
    start = Math.max(start, end);
  }
  return ordered;
}

/** Widths of the printable ASCII characters from the space on, in hundredths of an em, as in Helvetica. */
const widths =
  '28 28 36 56 56 89 67 19 33 33 39 58 28 33 28 28 56 56 56 56 56 56 56 56 56 56 28 28 58 58 58 56 102 67 67 72 72 67 61 78 72 28 50 67 56 83 72 78 67 78 72 67 61 72 67 94 67 67 61 28 28 28 47 56 33 56 56 50 56 56 28 56 56 22 22 50 22 83 56 56 56 56 33 50 28 56 50 72 50 50 50 33 26 33 58'
    .split(' ')
    .map(Number);

/**
 * How long a text is in a typical face. A PDF reader reports the width of a whole run, so a word
 * inside it is placed by its share. Good to a few points, which is enough to point at a word and
 * never used to decide what the word is.
 */
function advance(text: string): number {
  let sum = 0;
  for (const character of text) {
    if (/\p{M}/u.test(character)) continue;
    sum += widths[character.codePointAt(0)! - 32] ?? (hasArabic(character) ? 46 : 56);
  }
  return sum;
}
