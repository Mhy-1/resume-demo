import { endsEntry, headingOf } from './facts';
import type { Fact } from './facts';
import type { Report } from './examine';
import { dialled, orderOfRow } from './numbers';
import { isTurned } from './order';
import type { Row } from './order';
import { findSpaced, joinSpaced } from './spaced';
import { hasArabicLetter, isIcon, normalise } from './text';
import { right } from './types';
import type { Word } from './types';

export interface PlainCv {
  readonly rtl: boolean;
  readonly name: string;
  readonly headline: string;
  readonly phone: string;
  readonly email: string;
  /** Links and the place, separated by commas. */
  readonly links: string;
  /**
   * The groups of the telephone number are in the order that the layout suggests, on a page that is
   * stored back to front. Nothing written in the number confirms it, so its owner has to.
   */
  readonly unsure?: true;
  readonly sections: readonly PlainSection[];
}

export interface PlainSection {
  /** Empty for lines that stand before the first heading. They are shown, never dropped. */
  readonly title: string;
  /** One paragraph each. A line that starts with a bullet is a list item. */
  readonly lines: readonly string[];
}

interface Line {
  readonly words: readonly Word[];
  readonly text: string;
  readonly row: Row;
}

/**
 * Rebuilds the CV as one column from the order a person reads it in. Every readable word of the
 * page ends up in the result. What was never text, such as a number inside a picture, stays empty
 * for its owner to type.
 */
export function rebuild(report: Report): PlainCv {
  const spaced = findSpaced(report.received);
  const lines = report.rows
    .map((row): Line => {
      const words = joinSpaced(row.words, spaced).filter((word) => !isIcon(word.stored));
      return { words, text: spoken(words, report.rtl), row };
    })
    .filter((line) => line.text);

  const headings = headingLines(lines);
  const partOf = (line: Line) => line.words[0].part;
  const footer = lines.filter((line) => partOf(line) === 'footer');
  const header = lines.filter((line) => partOf(line) === 'header');
  const body = lines.filter((line) => !footer.includes(line) && !header.includes(line));
  const firstHeading = body.findIndex((line) => headings.has(line));
  // Without a heading there is no telling where the top ends, so only its first lines can hold contact details.
  const top = [...body.slice(0, firstHeading < 0 ? body.length : firstHeading), ...header];
  const own = new Set([...(firstHeading < 0 ? [...top.slice(0, 6), ...header] : top), ...footer]);

  const sections: { title: string; lines: Line[] }[] = [];
  for (const line of firstHeading < 0 ? [] : body.slice(firstHeading)) {
    if (headings.has(line)) sections.push({ title: tidyHeading(line.text), lines: [] });
    else sections.at(-1)!.lines.push(line);
    if (headingOf(sections.at(-1)!.title) === 'contact') own.add(line);
  }

  // A number under "References" is the number of somebody else.
  const ownWords = new Set([...own].flatMap((line) => line.row.words.map((word) => word.id)));
  const facts = (kind: Fact['kind']) =>
    report.present.filter((fact) => fact.kind === kind && fact.words.every((word) => ownWords.has(word.id)));
  const contact = [...facts('email'), ...facts('phone'), ...facts('link')];
  const factText = (fact: Fact | undefined) =>
    dialled(
      fact?.words
        .map((word) => word.seen)
        .join(' ')
        .replace(/[,;،]$/, '') ?? '',
    );

  const name = top.length ? top.reduce((best, line) => (sizeOf(line) > sizeOf(best) ? line : best)) : undefined;
  const others = top.filter((line) => line !== name);
  const headline = others.find(
    (line) => !contact.some((fact) => fact.words.some((word) => line.words.some((other) => other.id === word.id))),
  );
  const links = facts('link').map(factText);
  sections.unshift({ title: '', lines: others.filter((line) => line !== headline) });
  // A page number or "Confidential" is kept, but it is not about the person.
  sections.push({ title: '', lines: footer });

  const contactIds = new Set(contact.flatMap((fact) => fact.words.map((word) => word.id)));
  const plain = sections.flatMap((section): PlainSection[] => {
    const isContact = !section.title || headingOf(section.title) === 'contact';
    const rest = isContact
      ? section.lines.map((line) => without(line, contactIds)).filter((line) => line.text)
      : section.lines;
    if (isContact && section.title) links.push(...rest.map((line) => line.text));
    const kept = isContact && section.title ? [] : paragraphs(rest);
    return kept.length || (section.title && !isContact) ? [{ title: section.title, lines: kept }] : [];
  });

  // The same address or number in the body and in a footer is one.
  const main = [facts('phone')[0], facts('email')[0]].map(factText);
  const further = [...facts('phone'), ...facts('email')].map(factText);
  const keyOf = (entry: string) => normalise(entry).replace(/^\+?[\d ()./-]+$/, (number) => number.replace(/\D/g, ''));
  const listed = new Set(main.map(keyOf));
  const extra = [...further, ...links].filter((entry) => {
    const key = keyOf(entry);
    return !listed.has(key) && listed.add(key);
  });

  return {
    rtl: report.rtl,
    name: name?.text ?? '',
    headline: headline?.text ?? '',
    phone: main[0],
    email: main[1],
    links: extra.join(report.rtl ? '، ' : ', '),
    ...(facts('phone')
      .slice(0, 1)
      .some((fact) => isUnsure(fact, report))
      ? { unsure: true }
      : {}),
    sections: plain,
  };
}

function isUnsure({ words }: Fact, report: Report): boolean {
  if (!report.rtl || words.length < 2 || !isTurned(report.words.filter((word) => word.page === words[0].page))) return false;
  return !orderOfRow([...words].sort((a, b) => a.x - b.x)).sure;
}

/** Far apart on one line, such as a name and its dates: a comma does the work of the empty space. */
function spoken(words: readonly Word[], rtl: boolean): string {
  return words
    .map((word, index) => {
      const next = words[index + 1];
      const apart = next && emptyBetween(word, next, words) > word.size * 2.2;
      return word.seen + (apart && /[\p{L}\p{N})]$/u.test(word.seen) ? (rtl ? '،' : ',') : '');
    })
    .join(' ')
    .trim();
}

/** The empty space between two words that are read one after the other. Other words can stand between them. */
function emptyBetween(a: Word, b: Word, line: readonly Word[]): number {
  const [left, end] = a.x < b.x ? [right(a), b.x] : [right(b), a.x];
  const inside = line.filter((word) => word !== a && word !== b && right(word) > left && word.x < end);
  return inside.length ? 0 : end - left;
}

/** Known headings, and lines set exactly like most of them. */
function headingLines(lines: readonly Line[]): Set<Line> {
  const known = lines.filter((line) => headingOf(line.text));
  const styles = known.map(styleOf);
  const amount = new Map<string, number>();
  for (const line of lines) amount.set(styleOf(line), (amount.get(styleOf(line)) ?? 0) + line.words.length);
  const [body] = [...amount].reduce((most, style) => (style[1] > most[1] ? style : most), ['', 0]);
  const alike = lines.filter(
    (line) =>
      line.words.length < 5 && styles.filter((style) => style === styleOf(line)).length > 1 && styleOf(line) !== body,
  );
  return new Set([...known, ...alike]);
}

const sizeOf = (line: Line) => Math.max(...line.words.map((word) => word.size));
const styleOf = (line: Line) => `${line.words[0].font}/${line.words[0].size}`;

const tidyHeading = (text: string) =>
  text === text.toUpperCase() && /\p{Lu}/u.test(text) ? text[0] + text.slice(1).toLowerCase() : text.replace(/:$/, '');

/** A line without some of its words, and without the separators that stood around them. */
function without(line: Line, ids: ReadonlySet<number>): Line {
  const words = line.words.filter((word) => !ids.has(word.id));
  if (words.length === line.words.length) return line;
  const text = words
    .map((word) => word.seen)
    .join(' ')
    .replace(/([,;|،·•-])(?:\s+[,;|،·•-])+(?=\s|$)/g, '$1')
    .replace(/^[\s,;|،·•-]+|[\s,;|،·•-]+$/g, '');
  return { ...line, words, text };
}

/** Joins lines that were only broken by the width of the column, and lists that were set one word to a line. */
function paragraphs(lines: readonly Line[]): string[] {
  const result: { text: string; last: Line }[] = [];
  for (const line of lines) {
    const open = result.at(-1);
    if (open && continues(open.last, line, lines)) {
      open.text += ` ${line.text}`;
      open.last = line;
    } else {
      result.push({ text: line.text.replace(/^[•●▪◦‣·*–-]\s+/, '• '), last: line });
    }
  }
  const texts = result.map((paragraph) => paragraph.text);
  const list = texts.length > 2 && texts.every((text) => !/[.:•\d]/.test(text) && text.split(' ').length < 4);
  return list ? [texts.join(lines.some((line) => hasArabicLetter(line.text)) ? '، ' : ', ')] : texts;
}

function continues(previous: Line, line: Line, block: readonly Line[]): boolean {
  const [first] = line.words;
  const [start, end] = [previous.words[0], previous.words.at(-1)!];
  const drop = first.y - start.y;
  if (previous.row.page !== line.row.page || drop <= 0 || drop > first.size * 1.9) return false;
  if (styleOf(previous) !== styleOf(line) || end.font !== start.font) return false;
  if (/[.!?:؟]$/.test(previous.text) || /^[•●▪◦‣·*–-]\s/.test(line.text)) return false;

  const width = (words: readonly Word[]) => Math.max(...words.map(right)) - Math.min(...words.map((word) => word.x));
  const widest = Math.max(...block.map((other) => width(other.words)));
  if (widest < first.size * 13) return false;

  const goesOn = /^\p{Ll}/u.test(line.text) || joining.test(line.text);
  // A job or a degree ends with its date. Only a full line that plainly goes on is still open.
  if (endsEntry(previous.text)) return goesOn && width(previous.words) > widest * 0.75;
  if (!goesOn && endsEntry(line.text)) return false;
  if (/^[\p{Ll}\p{N}]/u.test(line.text)) return true;
  // Arabic has no capitals to mark a new sentence, so a line that is not short is taken as unfinished.
  return hasArabicLetter(line.text[0])
    ? width(previous.words) > widest * 0.6
    : width(previous.words) + first.width > widest * 0.94;
}

/** Arabic words that carry a sentence on. "وزارة" and its like begin with the same letter and do not. */
const joining =
  /^(?:و(?!زار|كال|حد[ةه]|اجه|رش)\p{L}|(?:ثم|أو|في|من|إلى|الى|على|عبر|مع|حتى|بعد|قبل|عن|بين|خلال|ضمن|التي|الذي|لدى)(?=\s))/u;
