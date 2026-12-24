import { digits, hasArabicLetter, hasLatinLetter } from './text';
import type { Word } from './types';

/**
 * Rows of numbers on a page that is stored back to front. There the file does not tell which end a
 * row begins at, so it is taken from what is written, and it is said when that is not enough.
 */
export interface RowOrder {
  /** Whether the row is read from the left. Null when it does not say, and runs like what stands beside it. */
  readonly fromLeft: boolean | null;
  /** Whether something in the numbers themselves says so, and not only how long the groups are. */
  readonly sure: boolean;
}

export const isNumber = (word: Word) =>
  /\p{N}/u.test(word.stored) && !hasLatinLetter(word.stored) && !hasArabicLetter(word.stored);
export const isWestern = (word: Word) => /\d/.test(word.stored);
export const isDash = (word: Word) => /^[-–—−/]$/.test(word.stored);

/** Decides a row by itself, before anybody looks at its neighbours. The words are given from left to right. */
export function orderOfRow(words: readonly Word[]): RowOrder {
  const numbers = words.filter(isNumber).map((word) => digits(word.stored));
  if (!numbers.length) return { fromLeft: null, sure: false };
  const [first, last] = [numbers[0], numbers[numbers.length - 1]];

  // Years run forward.
  const [from, to] = [monthOf(first), monthOf(last)];
  if (numbers.length === 2 && from && to) return { fromLeft: from <= to, sure: true };

  const [left, right] = [opening(first), opening(last)];
  if (left !== right) return { fromLeft: left > right, sure: true };

  // A score, a range or a count is not a telephone number.
  if (numbers.join('').replace(/\D/g, '').length < 7) return { fromLeft: null, sure: false };

  // Telephone numbers are set in short groups first and long groups last. A habit, not a proof.
  const [near, far] = [first, last].map((text) => text.replace(/\D/g, '').length);
  if (near !== far) return { fromLeft: near < far, sure: false };
  return { fromLeft: first.startsWith('0') && !last.startsWith('0'), sure: false };
}

/** How clearly a group opens a telephone number. Zeros do only in "00966": any short group can begin with them. */
function opening(text: string): number {
  if (text.includes('+')) return 2;
  return text.startsWith('(') || /^00[1-9]\d\d/.test(text) ? 1 : 0;
}

/** Months since the year 0 for "2017", "03/2017" and "2017/03". */
function monthOf(text: string): number | null {
  const match = /^(?:(\d{1,2})[/.])?((?:13|14|19|20)\d\d)(?:[/.](\d{1,2}))?$/.exec(text);
  return match && Number(match[2]) * 12 + Number(match[1] ?? match[3] ?? 0);
}

/** In a line that runs to the left the sign of "+966" is drawn behind it, and stored where it is drawn. */
export const dialled = (text: string) =>
  text.replace(/^(\p{Nd}{1,3})\+(?=[\s(])/u, '+$1').replace(/^(\p{Nd}{8,15})\+$/u, '+$1');
