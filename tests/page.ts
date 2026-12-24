import type { Source, TextItem } from '../src/core/types';

export const letter = { width: 612, height: 792 };

/** A run of text with every character half an em wide, so that positions can be checked by hand. */
export function run(text: string, x: number, y: number, extra: Partial<TextItem> = {}): TextItem {
  const size = extra.size ?? 10;
  return {
    text,
    page: 0,
    x,
    y,
    width: text.length * size * 0.5,
    height: size,
    size,
    font: 'body',
    rtl: false,
    ...extra,
  };
}

/** A run that ends at x and is read from there to the left. */
export const runToLeft = (text: string, x: number, y: number, extra: Partial<TextItem> = {}): TextItem => {
  const item = run(text, x, y, { rtl: true, ...extra });
  return { ...item, x: x - item.width };
};

export const sourceOf = (items: readonly TextItem[], extra: Partial<Source> = {}): Source => ({
  format: 'pdf',
  pages: [letter],
  items,
  pictures: [],
  ...extra,
});

/** The same numbers on every machine. */
export function dice(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function shuffled<T>(list: readonly T[], roll: () => number): T[] {
  const result = [...list];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(roll() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}
