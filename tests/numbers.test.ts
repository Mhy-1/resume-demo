import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { examine } from '../src/core/examine';
import { rebuild } from '../src/core/plain';
import { normalise } from '../src/core/text';
import type { TextItem } from '../src/core/types';
import { readPdf } from '../src/readers/pdf-source';
import { run, sourceOf } from './page';

/** Arabic as a browser stores it in a PDF: letter by letter, from left to right. */
function turned(text: string, y: number): TextItem[] {
  let x = 560;
  const letters = [...text].flatMap((letter) => {
    x -= letter === ' ' ? 3 : 5;
    return letter === ' ' ? [] : [run(letter, x, y, { rtl: true })];
  });
  return letters.reverse();
}

/** A row as it is seen from left to right, stored from left to right like everything on such a page. */
function row(seen: string, y: number): TextItem[] {
  let x = 200;
  return seen.split(' ').map((text) => {
    const item = run(text, x, y, { rtl: /[\u0600-\u06ff]/.test(text) });
    x += item.width + 3;
    return item;
  });
}

const page = (seen: string) => [
  ...turned('نورة السالم', 40),
  ...turned('مهندسة بيانات في المدفوعات', 56),
  ...row(seen, 90),
  ...turned('الخبرة العملية', 120),
  ...turned('عملت في البنك سنوات طويلة', 136),
];
const readRow = (seen: string) => {
  const words = examine(sourceOf(page(seen))).rows.find((line) => line.words[0].y === 90)!.words;
  return words.map((word) => word.seen).join(' ');
};

test('on a page stored back to front every row of numbers is read the way it is written', () => {
  const rows: [seen: string, read: string][] = [
    ['noura@example.com | +966 50 123 4567', 'noura@example.com | +966 50 123 4567'],
    ['noura@example.com | 4567 123 50 966+', '966+ 50 123 4567 | noura@example.com'],
    ['+966 11 000 0132', '+966 11 000 0132'],
    ['0132 000 11 966+', '966+ 11 000 0132'],
    ['00966 50 123 0456', '00966 50 123 0456'],
    ['(011) 000 0132', '(011) 000 0132'],
    ['0132 000 (011)', '(011) 000 0132'],
    ['050 123 4567', '050 123 4567'],
    ['50 123 4567', '50 123 4567'],
    ['4567 123 50', '50 123 4567'],
    ['٠١٣٢ ٠٠٠ ٠١١', '٠١١ ٠٠٠ ٠١٣٢'],
    ['Halden Bank 2017 – 2021', 'Halden Bank 2017 – 2021'],
    ['Halden Bank | 2017 – 2021', 'Halden Bank | 2017 – 2021'],
    ['2017 – 2021 Halden Bank', '2017 – 2021 Halden Bank'],
    ['03/2017 – 11/2017', '03/2017 – 11/2017'],
    ['2021 – 2017', '2017 – 2021'],
    ['٢٠٢١ – ٢٠١٧', '٢٠١٧ – ٢٠٢١'],
    ['10+ years of experience', '10+ years of experience'],
    ['3 products in Riyadh', '3 products in Riyadh'],
    ['Python 3', 'Python 3'],
    ['AWS Certified 2021', 'AWS Certified 2021'],
    ['٢٠٢١ Figma', 'Figma ٢٠٢١'],
    ['GPA 4.75 / 5', 'GPA 4.75 / 5'],
    ['4.75 / 5 GPA', '4.75 / 5 GPA'],
    ['5 / 4.75', '4.75 / 5'],
    ['Levels 10 - 15', 'Levels 10 - 15'],
    ['10 - 15 people', '10 - 15 people'],
    ['50 - 40', '40 - 50'],
  ];
  for (const [seen, read] of rows) assert.equal(readRow(seen), read, seen);
});

const phoneOf = (seen: string) => {
  const { phone, unsure } = rebuild(examine(sourceOf(page(seen))));
  return [phone, unsure ?? false];
};

test('a telephone number is certain only when something written in it says where it begins', () => {
  assert.deepEqual(phoneOf('+966 50 123 4567'), ['+966 50 123 4567', false]);
  assert.deepEqual(phoneOf('4567 123 50 966+'), ['+966 50 123 4567', false]);
  assert.deepEqual(phoneOf('noura@example.com | 4567 123 50 966+'), ['+966 50 123 4567', false]);
  assert.deepEqual(phoneOf('(011) 000 0132'), ['(011) 000 0132', false]);
  assert.deepEqual(phoneOf('966501234567+'), ['+966501234567', false]);
  assert.deepEqual(phoneOf('0501234567'), ['0501234567', false]);
  for (const seen of ['050 123 4567', '4567 123 050', '50 123 4567', '٠١٣٢ ٠٠٠ ٠١١', '050 123 0045', '0045 123 050'])
    assert.equal(phoneOf(seen)[1], true, seen);
  assert.deepEqual(phoneOf('00966 50 123 0045'), ['00966 50 123 0045', false], 'only a long group is a prefix');
});

test('the doubt is about the number that was taken, on a page that is read from the right', () => {
  const second = [...page('+966 50 123 4567'), ...row('011 123 4567', 104)];
  assert.equal(rebuild(examine(sourceOf(second))).unsure, undefined, 'a second number does not mark the first');

  const lines = ['Mara Ellison', 'Product designer', '503 555 0132', 'Experience', 'Designer at a bank for years.'];
  const english = [
    ...lines.map((text, index) => run(text, 40, 40 + index * 20, { size: index ? 10 : 20 })),
    ...turned('مارا إليسون', 40),
  ];
  const cv = rebuild(examine(sourceOf(english)));
  assert.equal(cv.phone, '503 555 0132');
  assert.equal(cv.unsure, undefined, 'an English page with one Arabic name');
});

test('a number that is written into a word does not make a file unreadable', () => {
  assert.doesNotThrow(() => phoneOf('Tel:050 1234567(WhatsApp)'));
});

test('a number on a page that is stored as it is read is never in doubt', () => {
  const lines = ['Mara Ellison', 'Product designer', '503 555 0132', 'Experience', 'Designer at a bank for years.'];
  const cv = rebuild(
    examine(sourceOf(lines.map((text, index) => run(text, 40, 40 + index * 20, { size: index ? 10 : 20 })))),
  );
  assert.equal(cv.phone, '503 555 0132');
  assert.equal(cv.unsure, undefined);
});

test('the same rows in a file that Chrome printed', async () => {
  const data = new Uint8Array(readFileSync(join(import.meta.dirname, 'files/numbers-from-chrome.pdf')));
  const report = examine(await readPdf(await getDocument({ data, verbosity: 0 }).promise, OPS));
  assert.deepEqual(
    report.rows.map((line) => normalise(line.words.map((word) => word.seen).join(' '))),
    [
      'نورة السالم',
      'مهندسة بيانات في المدفوعات والخدمات العامة',
      'noura@example.com | +966 50 123 4567',
      '966+ 50 123 4567 | noura@example.com',
      '+966 11 000 0132',
      'الجوال 966+ 11 000 0132',
      'الخبرة العملية',
      'Halden Bank 2017 – 2021',
      '10+ years of experience',
      'بنك الواحة 2017 – 2021',
      'عملت مهندسة بيانات في بنك الواحة وفريق المدفوعات سنوات طويلة',
      '(011) 000 0132',
      '50 123 4567',
      '٠١١ ٠٠٠ ٠١٣٢',
      '966501234567+',
    ].map(normalise),
  );
  const cv = rebuild(report);
  assert.equal(cv.phone, '+966 50 123 4567');
  assert.equal(cv.links, '+966 11 000 0132');
});
