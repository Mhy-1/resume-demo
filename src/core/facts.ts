import { headings } from './headings';
import { dialled } from './numbers';
import { normalise } from './text';
import { middle, right } from './types';
import type { Word } from './types';

export type FactKind = 'section' | 'date' | 'email' | 'phone' | 'link';

export interface Fact {
  readonly kind: FactKind;
  readonly words: readonly Word[];
  /** A section's canonical name, or the text of the match with digits written 0 to 9. */
  readonly value: string;
}

const months =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|' +
  'يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر|' +
  'محرم|صفر|ربيع الاول|ربيع الاخر|ربيع الثاني|جمادي الاولي|جمادي الاخره|رجب|شعبان|رمضان|شوال|ذو القعده|ذو الحجه';
const year = '(?:19[5-9]\\d|20[0-4]\\d)|1[34]\\d\\d ?ه(?!\\p{L})';
const point = `(?:(?:${months})\\.?,? (?:${year})|(?:0?[1-9]|1[0-2])[/.](?:${year})|(?:${year}))`;
const now = 'present|now|today|current|ongoing|الان|حتي الان|حتي اليوم|الحاضر|الحالي|مستمر';
const range = new RegExp(
  `(?<![\\p{L}\\p{N}/.,-])${point}( ?(?:-|to|until|الي|حتي) ?(?:${point}|${now}))?(?![\\p{L}\\p{N}/%])`,
  'gu',
);
const since = new RegExp(`(?<!\\p{L})(?:since|منذ) (?:${year})(?!\\p{N})`, 'gu');

const email = /(?<![\p{L}\p{N}._%+-])[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?![\p{L}\p{N}])/gu;
const phone = /(?<![\p{L}\p{N}/.,-])(?:(?:\+|00)?\(?\d|\d{1,3}\+ \(?\d)(?:[ .()/-]{0,2}\d){6,14}(?:(?<!000)\+)?(?![\p{L}\p{N}%+])/gu;
const link =
  /(?<![\p{L}\p{N}@._/-])(?:https?:\/\/|www\.)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|net|org|io|dev|me|co|app|ai|edu|gov|design|info|link|page|site|sa|ae|eg|uk|de|fr|es|ca|us|eu|example)(?:\/[^\s,;]*)?(?![\p{L}\p{N}@])/gu;

/** Written like a web address, and never one in a CV. */
const products = new Set(['asp.net', 'ado.net', 'vb.net', 'ml.net', 'socket.io', 'draw.io', 'crates.io', 'fly.io']);

/**
 * What a parser can recognise in words taken in the given order: section headings, dates, e-mail
 * addresses, phone numbers and links, in English and Arabic. Run it over the stored order to know
 * what a machine gets, and over the reading order to know what is on the page.
 */
export function recognise(words: readonly Word[], read: (word: Word) => string): Fact[] {
  return inRuns(words).flatMap((run) => {
    const texts = run.map((word) => normalise(read(word)));
    const line = texts.join(' ');
    const facts: Fact[] = [];
    const taken: [number, number][] = [];

    const add = (kind: FactKind, start: number, value: string, end = start + value.length) => {
      if (taken.some(([from, to]) => start < to && end > from)) return;
      taken.push([start, end]);
      facts.push({ kind, words: covering(run, texts, start, end), value });
    };

    const section = headingOf(line);
    if (section) add('section', 0, section, line.length);
    for (const match of line.matchAll(email)) add('email', match.index, match[0]);
    for (const match of line.matchAll(link)) if (!products.has(match[0])) add('link', match.index, match[0]);
    for (const match of line.matchAll(since)) add('date', match.index, match[0]);
    for (const match of line.matchAll(range)) if (isDate(line, match)) add('date', match.index, match[0]);
    for (const match of line.matchAll(phone)) {
      const number = dialled(match[0]);
      if (isPhone(number)) add('phone', match.index, number, match.index + match[0].length);
    }
    return facts;
  });
}

/** A line that closes with a date or a range of dates. */
export const endsWithDate = (text: string) => closingDate(text) !== null;

/**
 * "Halden Bank, 2017 – 2021" names a job and "Northgate School, 2014" a degree: the date is a range or
 * stands apart. "Used in nine markets in 2021" is a sentence.
 */
export function endsEntry(text: string): boolean {
  const date = closingDate(text);
  return date !== null && (date.isRange || !date.before || /[,،;:|(·•-]$/.test(date.before));
}

function closingDate(text: string): { before: string; isRange: boolean } | null {
  const line = normalise(text).trim();
  const match = [...line.matchAll(range)].find((date) => date.index + date[0].length === line.length);
  return match ? { before: line.slice(0, match.index).trimEnd(), isRange: match[1] !== undefined } : null;
}

export function headingOf(line: string): string | null {
  const plain = normalise(line)
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return headings.get(plain) ?? null;
}

/** Words that follow each other and sit next to each other: what comes out as one line of text. */
function inRuns(words: readonly Word[]): Word[][] {
  const runs: Word[][] = [];
  for (const word of words) {
    const run = runs.at(-1);
    const last = run?.at(-1);
    const gap = last ? Math.max(word.x - right(last), last.x - right(word)) : Infinity;
    const level =
      last && last.page === word.page && Math.abs(middle(word) - middle(last)) < Math.min(word.size, last.size) * 0.45;
    if (run && level && gap < word.size * 2.2) run.push(word);
    else runs.push([word]);
  }
  return runs;
}

function covering(run: readonly Word[], texts: readonly string[], start: number, end: number): Word[] {
  let at = 0;
  return run.filter((_, index) => {
    const from = at;
    at += texts[index].length + 1;
    return from < end && from + texts[index].length > start;
  });
}

/** A lone year is a date at the end of a line or in brackets, not in "served 2019 customers". */
function isDate(line: string, match: RegExpMatchArray): boolean {
  const text = match[0];
  if (!/^\d{4}$/.test(text)) return true;
  const before = line.slice(0, match.index).trimEnd();
  const after = line.slice(match.index! + text.length).trimStart();
  return (!after || /^[),;:|.-]/.test(after) || !before) && !/[$#€£]$/.test(before);
}

/** Eight to fifteen digits, and either a sign that it is dialled or a way of grouping that is not a pair of years. */
function isPhone(text: string): boolean {
  const count = text.replace(/\D/g, '').length;
  if (count < 8 || count > 15) return false;
  if (/^(?:19|20)\d\d\D+(?:19|20)\d\d$/.test(text)) return false;
  return /^(?:\+|0|\()/.test(text) || /\d[ .)/-]+\d+[ .-]+\d/.test(text);
}
