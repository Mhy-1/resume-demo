import { skills } from './skills';
import type { Report } from './examine';
import { findSpaced, joinSpaced } from './spaced';
import { letters, normalise } from './text';
import type { Word } from './types';

export interface Term {
  readonly name: string;
  /** Where the posting asks for it, with the exact words around it. */
  readonly asked: { readonly before: string; readonly match: string; readonly after: string };
}

export interface TermMatch extends Term {
  /**
   * 'read': the words follow each other in what a parser gets.
   * 'broken': they follow each other on the page, but not in what a parser gets.
   * 'missing': they are not on the page.
   */
  readonly state: 'read' | 'broken' | 'missing';
  /** The words that prove it, one group for every place. */
  readonly places: readonly (readonly Word[])[];
}

interface Token {
  readonly key: string;
  /** The key without one letter that Arabic writes together with the next word: و ف ب ل ك. */
  readonly bare: string;
  readonly raw: string;
  readonly start: number;
  readonly end: number;
}

/**
 * Cuts text into words for matching. A word never matches inside another word, because only whole
 * tokens are compared: "Java" is not in "JavaScript". The signs in C++, C# and .NET are part of the
 * word, and "وPython" is two words, because it is written with two alphabets.
 */
export function tokens(text: string): Token[] {
  const arabic = '[\\p{Script=Arabic}\\p{M}\\u0640]+';
  const other = '(?:(?!\\p{Script=Arabic})[\\p{L}\\p{M}\\p{N}])+(?:\\+\\+|#)?';
  const pattern = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])\\.(?=NET\\b)\\p{L}+|${arabic}|${other}`, 'giu');
  return [...text.matchAll(pattern)].map((match) => {
    const key = keyOf(match[0]);
    return {
      key,
      bare: key.replace(/^[وفبلك](?=[\u0600-\u06ff]{3})/, ''),
      raw: match[0],
      start: match.index,
      end: match.index + match[0].length,
    };
  });
}

const isSame = (word: Token, wanted: Token) => word.key === wanted.key || word.bare === wanted.key;

/** Same word: capitals, accents, Arabic letter forms, an attached ال and a plural s are ignored. */
function keyOf(raw: string): string {
  const word = normalise(raw);
  if (/^[\u0600-\u06ff]/.test(word)) return word.replace(/^(?:[وفبك]?ال|لل)(?=..)/, '');
  return /[a-z]{3}s$/.test(word) && !/(?:ss|us|is|ics|js|aws|css|ops)$/.test(word) ? word.slice(0, -1) : word;
}

/** The terms of a posting: known skills, and names in it that are written like one, such as "OpenAPI". */
export function termsOf(posting: string): Term[] {
  const words = tokens(posting);
  const taken = new Set<number>();
  const found = new Map<string, Term & { at: number }>();

  const add = (name: string, at: number, length: number) => {
    for (let index = at; index < at + length; index += 1) taken.add(index);
    const key = tokens(name)
      .map((token) => token.key)
      .join(' ');
    if (!found.has(key))
      found.set(key, { name, at, asked: quoteFrom(posting, words[at].start, words[at + length - 1].end) });
  };

  const known = skills
    .map((skill) => ({ ...skill, parts: tokens(skill.name) }))
    .sort((a, b) => b.parts.length - a.parts.length);
  for (const { name, exactCase, parts } of known) {
    for (let at = 0; at + parts.length <= words.length; at += 1) {
      const here = parts.every((part, index) => {
        const word = words[at + index];
        return !taken.has(at + index) && isSame(word, part) && (!exactCase || word.raw === part.raw);
      });
      if (!here) continue;
      const [first, last] = [words[at], words[at + parts.length - 1]];
      if (exactCase && (opensSentence(posting, first) || !standsAlone(posting, first.start, last.end))) continue;
      if (inOnePhrase(posting, words.slice(at, at + parts.length))) add(name, at, parts.length);
    }
  }

  words.forEach((word, at) => {
    if (!taken.has(at) && looksLikeName(word.raw)) add(word.raw, at, 1);
  });

  return [...found.values()].sort((a, b) => a.at - b.at).map(({ name, asked }) => ({ name, asked }));
}

const everyday = new Set([
  'AM',
  'PM',
  'CV',
  'HR',
  'US',
  'USA',
  'UK',
  'EU',
  'UAE',
  'KSA',
  'PTO',
  'LLC',
  'INC',
  'LTD',
  'CEO',
  'CTO',
  'COO',
  'CFO',
  'VP',
  'FAQ',
  'PDF',
  'ID',
  'OK',
  'TBD',
  'NDA',
  'EEO',
  'BA',
  'BS',
  'BSC',
  'MA',
  'MS',
  'MSC',
  'MBA',
  'PHD',
  'IT',
  'WE',
  'YOU',
  'THE',
  'AND',
  'OR',
  'NOT',
  'MUST',
  'II',
  'III',
  'IV',
]);

/** Capitals where a sentence would not have them: an acronym, or a capital inside the word. */
function looksLikeName(raw: string): boolean {
  if (everyday.has(raw.toUpperCase()) || raw.length > 20) return false;
  return /^[A-Z]{2,6}\d*$/.test(raw) || /^[A-Za-z]*[a-z][A-Z][A-Za-z]*$/.test(raw);
}

/** "Go to the office" is not about Go: the capital belongs to the sentence. */
const opensSentence = (text: string, { start, end }: Token) =>
  /(?:^|[.!?:\n]\s*)$/.test(text.slice(0, start)) && /^ \p{Ll}/u.test(text.slice(end));

/** What can follow a skill after a hyphen and leave it the same skill: "React-based", "SQL-heavy". */
const ending =
  /^-(?:based|driven|first|focused|friendly|heavy|led|like|native|only|oriented|powered|ready|related|style)\b/i;
const single = new Set(skills.flatMap((skill) => (tokens(skill.name).length === 1 ? [tokens(skill.name)[0].key] : [])));

/**
 * Asked only of skills that are everyday words too. The R in "R&D" and the Go in "Go-to-market" are
 * parts of another word, unless what is joined to them is an ending or another skill. The AWS in
 * "AWS-certified" can only be AWS.
 */
function standsAlone(text: string, start: number, end: number): boolean {
  const before = /[\p{L}\p{N}]+(?=[&-]$)/u.exec(text.slice(Math.max(0, start - 40), start));
  const after = /^[&-]([\p{L}\p{N}]+)/u.exec(text.slice(end, end + 40));
  const isSkill = (word: string) => single.has(keyOf(word));
  return (!before || isSkill(before[0])) && (!after || isSkill(after[1]) || ending.test(after[0]));
}

/** Parts of one term are separated by a space or a joining sign, never by a comma or a new line. */
function inOnePhrase(text: string, parts: readonly Token[]): boolean {
  return parts.slice(1).every((part, index) => /^(?: |[-./&]| [&/] )$/.test(text.slice(parts[index].end, part.start)));
}

function quoteFrom(text: string, start: number, end: number): Term['asked'] {
  const line = [text.lastIndexOf('\n', start - 1) + 1, text.indexOf('\n', end)];
  const from = Math.max(line[0], start - 60);
  const to = Math.min(line[1] < 0 ? text.length : line[1], end + 60);
  const before = text.slice(from, start);
  const after = text.slice(end, to);
  return {
    before: from > line[0] ? `…${before.replace(/^\S*\s/, '')}` : before,
    match: text.slice(start, end),
    after: to < (line[1] < 0 ? text.length : line[1]) ? `${after.replace(/\s\S*$/, '')}…` : after,
  };
}

/** Looks for each term in what a parser gets, then on the page. Every answer carries its evidence. */
export function matchTerms(terms: readonly Term[], report: Report): TermMatch[] {
  const received = index(report.received, (word) => letters(word.stored));
  const page = index(
    joinSpaced(
      report.rows.flatMap((row) => row.words),
      findSpaced(report.received),
    ),
    (word) => word.seen,
  );
  const exact = new Set(skills.filter((skill) => skill.exactCase).map((skill) => skill.name));

  return terms.map((term) => {
    const wanted = tokens(term.name);
    const read = placesOf(wanted, received, exact.has(term.name));
    if (read.length) return { ...term, state: 'read', places: read };
    const seen = placesOf(wanted, page, exact.has(term.name));
    return { ...term, state: seen.length ? 'broken' : 'missing', places: seen };
  });
}

interface Entry {
  readonly token: Token;
  readonly word: Word;
}

const index = (words: readonly Word[], read: (word: Word) => string): Entry[] =>
  words.flatMap((word) => tokens(read(word)).map((token) => ({ token, word })));

/** "Design. System" is not "design system": a comma or a full stop between two words ends the phrase. */
function followsOn(a: Entry, b: Entry): boolean {
  const between =
    a.word === b.word
      ? a.word.seen.slice(a.token.end, b.token.start)
      : a.word.seen.slice(a.token.end) + b.word.seen.slice(0, b.token.start);
  return /^[-./&]?$/.test(between) && !(a.word !== b.word && between === '.');
}

function placesOf(wanted: readonly Token[], text: readonly Entry[], exactCase: boolean): Word[][] {
  const places: Word[][] = [];
  if (!wanted.length) return places;
  for (let at = 0; at + wanted.length <= text.length; at += 1) {
    const entries = text.slice(at, at + wanted.length);
    const same = wanted.every(
      (part, index) => isSame(entries[index].token, part) && (!exactCase || entries[index].token.raw === part.raw),
    );
    const [first, last] = [entries[0], entries[entries.length - 1]];
    const alone =
      !exactCase ||
      (standsAlone(first.word.seen, first.token.start, first.token.end) &&
        standsAlone(last.word.seen, last.token.start, last.token.end)) ||
      (first !== last && first.word === last.word && standsAlone(first.word.seen, first.token.start, last.token.end));
    if (same && alone && entries.every((entry, part) => part === 0 || followsOn(entries[part - 1], entry)))
      places.push([...new Set(entries.map((entry) => entry.word))]);
  }
  return places;
}
