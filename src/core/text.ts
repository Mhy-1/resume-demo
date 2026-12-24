const arabic = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/u;
const arabicLetter = /[\u0620-\u064a\u066e-\u06d3\u06d5\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufefc]/u;
const latinLetter = /\p{Script=Latin}/u;

export const hasArabic = (text: string) => arabic.test(text);
export const hasArabicLetter = (text: string) => arabicLetter.test(text);
export const hasLatinLetter = (text: string) => latinLetter.test(text);
export const isNumber = (text: string) => /^\p{N}+$/u.test(text);

/** Icon fonts live in the private use area: a code that means nothing outside its own font. */
export const isIcon = (text: string) => /^\p{Co}+$/u.test(text);

/** A glyph the file gives no character for. A parser receives nothing it can use. */
export const isLost = (character: string) => /[\p{Co}\p{Cc}\ufffd]/u.test(character);

/** Presentation forms are shapes of a letter, not the letter. NFKC maps them back. */
export function letters(text: string): string {
  return [...text]
    .map((character) =>
      /[\ufb50-\ufdff\ufe70-\ufeff\ufb00-\ufb06]/u.test(character) ? character.normalize('NFKC') : character,
    )
    .join('');
}

export function digits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
}

/**
 * Two spellings that a person would call the same word become the same string:
 * case, accents, Arabic vowel marks and tatweel, the forms of alef, ya and ta marbuta,
 * hamza carriers, the look-alikes that some fonts store, digits, and curly punctuation. For matching only, never for display.
 */
export function normalise(text: string): string {
  return digits(letters(text))
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/\u0640/g, '')
    .replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627')
    .replace(/[\u0649\u06cc]/g, '\u064a')
    .replace(/[\u0629\u06be\u06c1\u06d5]/g, '\u0647')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064a')
    .replace(/\u06a9/g, '\u0643')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase();
}

/** Majority of strong letters. Digits and punctuation do not vote. */
export function readsRightToLeft(texts: Iterable<string>): boolean {
  let balance = 0;
  for (const text of texts) {
    for (const character of text) {
      if (hasArabicLetter(character)) balance += 1;
      else if (hasLatinLetter(character)) balance -= 1;
    }
  }
  return balance > 0;
}
