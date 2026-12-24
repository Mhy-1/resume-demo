import { around, middle, right } from './types';
import type { Word } from './types';

/** A word whose letters were set apart, so that a parser receives loose letters. */
export interface Spaced {
  readonly letters: readonly Word[];
  /** The words a person sees, one Word each, covering the letters it is made of. */
  readonly words: readonly Word[];
}

/** Finds runs such as "E X P E R I E N C E": four or more single letters in a row, evenly set. */
export function findSpaced(words: readonly Word[]): Spaced[] {
  const found: Spaced[] = [];
  let run: Word[] = [];
  const close = () => {
    if (run.length > 3) found.push({ letters: run, words: regroup(run) });
    run = [];
  };
  for (const word of words) {
    const last = run.at(-1);
    const single = /^\p{L}$/u.test(word.stored) && !word.rtl;
    const follows =
      last &&
      last.page === word.page &&
      Math.abs(middle(last) - middle(word)) < word.size * 0.3 &&
      word.x > last.x &&
      word.x - right(last) < word.size * 1.6;
    if (run.length && !(single && follows)) close();
    if (single) run.push(word);
  }
  close();
  return found;
}

/** Replaces loose letters by the words they were meant to be. */
export function joinSpaced(words: readonly Word[], spaced: readonly Spaced[]): Word[] {
  const starts = new Map(spaced.map((run) => [run.letters[0].id, run]));
  const inside = new Set(spaced.flatMap((run) => run.letters.map((letter) => letter.id)));
  return words.flatMap((word) => starts.get(word.id)?.words ?? (inside.has(word.id) ? [] : [word]));
}

function regroup(run: readonly Word[]): Word[] {
  const gaps = run.slice(1).map((word, index) => word.x - right(run[index]));
  const usual = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
  const groups: Word[][] = [[run[0]]];
  gaps.forEach((gap, index) => {
    if (gap > usual * 1.7 && gap > run[0].size * 0.4) groups.push([]);
    groups.at(-1)!.push(run[index + 1]);
  });
  return groups.map((letters) => {
    const text = letters.map((letter) => letter.stored).join('');
    return { ...letters[0], ...around(letters), stored: text, seen: text };
  });
}
