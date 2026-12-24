import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { examine } from '../src/core/examine';
import { rebuild } from '../src/core/plain';
import { matchTerms, termsOf } from '../src/core/posting';
import { threadThrough } from '../src/core/thread';
import type { Source, Word } from '../src/core/types';
import { texts } from '../src/app/text';
import { readPdf } from '../src/readers/pdf-source';

const root = join(import.meta.dirname, '..');
const kept = (name: string): Source => JSON.parse(readFileSync(join(root, `src/samples/${name}.json`), 'utf8'));
const reports = Object.fromEntries(['designed', 'plain', 'arabic'].map((name) => [name, examine(kept(name))]));
const counts = (name: string) => reports[name].findings.map(({ kind, count }) => [kind, count]);

test('what the site shows of a sample is what its PDF gives when it is opened like any other file', async () => {
  for (const name of Object.keys(reports)) {
    const data = new Uint8Array(readFileSync(join(root, `public/samples/${name}.pdf`)));
    const read = await readPdf(await getDocument({ data, verbosity: 0 }).promise, OPS);
    assert.deepEqual(JSON.parse(JSON.stringify(read)), kept(name), name);
  }
});

test('the designed CV is fractured in four ways, and the plain one with the same words in none', () => {
  assert.deepEqual(counts('designed'), [
    ['columns', 26],
    ['contact', 1],
    ['letters', 3],
    ['icons', 19],
  ]);
  assert.deepEqual(
    reports.designed.findings[0].passage.map((part) => part.text),
    ['Cut checkout drop-off from 38% to', 'Pottery, sea swimming', '21% in two quarters.'],
  );
  assert.deepEqual(counts('plain'), []);
});

test('the Arabic CV is stored back to front, and is still read line by line as it is seen', () => {
  assert.deepEqual(counts('arabic'), [
    ['backwards', 88],
    ['columns', 22],
    ['lost', 3],
    ['icons', 17],
  ]);
  const lines = reports.arabic.rows.map((row) => row.words.map((word) => word.seen).join(' '));
  assert.ok(lines.includes('وخفّضت زمن التقارير من ساعات إلى دقائق.'));
  assert.ok(lines.includes('رفعت دقة التوقعات من ٦٢٪ إلى'));
  assert.equal(reports.arabic.recognised.filter((fact) => fact.kind === 'section').length, 0);
  assert.equal(reports.arabic.present.filter((fact) => fact.kind === 'section').length, 7);
});

test('the Arabic jobs come out as a person reads them: employer first, then the years', () => {
  const lines = rebuild(reports.arabic).sections[0].lines;
  for (const line of ['مدفوعات سنا، ٢٠٢١ – الآن', 'بنك الواحة، ٢٠١٧ – ٢٠٢١', 'استوديو مدار، ٢٠١٤ – ٢٠١٧']) {
    assert.ok(lines.includes(line), `${line} is not in ${lines.join(' | ')}`);
  }
});

test('the sample postings are read in full, and show every kind of answer', () => {
  const answers = (lang: 'en' | 'ar', name: string) =>
    Object.groupBy(matchTerms(termsOf(texts[lang].post.text), reports[name]), (match) => match.state);
  const named = (list: readonly { name: string }[] | undefined) => (list ?? []).map((match) => match.name);

  const english = answers('en', 'designed');
  assert.deepEqual(named(english.broken), ['interaction design']);
  assert.deepEqual(named(english.missing), ['usability testing', 'accessibility', 'WCAG', 'TypeScript']);
  assert.deepEqual(named(english.read), [
    'checkout',
    'design system',
    'payments',
    'Figma',
    'prototyping',
    'SQL',
    'English',
    'Spanish',
  ]);

  const arabic = answers('ar', 'arabic');
  assert.deepEqual(named(arabic.broken), ['المدفوعات', 'هندسة البيانات', 'مستودع بيانات']);
  assert.deepEqual(named(arabic.missing), ['Snowflake', 'نمذجة البيانات', 'تحليل البيانات', 'اللغة الإنجليزية']);
  assert.deepEqual(named(arabic.read), ['SQL', 'Python', 'Airflow', 'dbt']);
});

test('the thread joins every stretch of words to the next, and is warm only where the order breaks', () => {
  for (const report of Object.values(reports)) {
    const stitches = threadThrough(report, 0);
    assert.ok(stitches.length > 20);
    if (!report.breaks.length) assert.ok(stitches.every((stitch) => !stitch.broken));
  }
  const crossings = threadThrough(reports.designed, 0).filter((stitch) => stitch.broken).length;
  assert.equal(crossings, reports.designed.breaks.length);
});

test('the thread runs between the lines and not through the words', () => {
  const report = reports.designed;
  const struck = threadThrough(report, 0).flatMap((stitch) =>
    levels(stitch.d).flatMap((level) => report.received.filter((word) => crosses(level, word))),
  );
  assert.deepEqual(
    struck.map((word) => word.stored),
    [],
  );
});

/** The level stretches of a path: where it runs along a line of text, if it does. */
function levels(d: string): { y: number; from: number; to: number }[] {
  const found: { y: number; from: number; to: number }[] = [];
  let [x, y] = [0, 0];
  for (const [, command, list] of d.matchAll(/([MHCq])([^MHCq]*)/g)) {
    const values = list.trim().split(/[ ,]+/).map(Number);
    if (command === 'H') found.push({ y, from: Math.min(x, values[0]), to: Math.max(x, values[0]) });
    if (command === 'H') x = values[0];
    else if (command === 'q') [x, y] = [x + values.at(-2)!, y + values.at(-1)!];
    else [x, y] = [values.at(-2)!, values.at(-1)!];
  }
  return found;
}

const crosses = (level: { y: number; from: number; to: number }, word: Word) =>
  level.y > word.y + word.height * 0.3 &&
  level.y < word.y + word.height * 0.75 &&
  level.to > word.x + 2 &&
  level.from < word.x + word.width - 2;
