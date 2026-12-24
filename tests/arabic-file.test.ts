import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { headingOf } from '../src/core/facts';
import { examine } from '../src/core/examine';
import { rebuild } from '../src/core/plain';
import { normalise } from '../src/core/text';
import { readPdf } from '../src/readers/pdf-source';

const data = new Uint8Array(readFileSync(join(import.meta.dirname, 'files/arabic-from-chrome.pdf')));
const report = examine(await readPdf(await getDocument({ data, verbosity: 0 }).promise, OPS));
const cv = rebuild(report);

/** Fonts store look-alikes of some letters, so lines are compared the way words are matched. */
const same = (actual: readonly string[], expected: readonly string[]) =>
  assert.deepEqual(actual.map(normalise), expected.map(normalise));

test('an Arabic page that Chrome printed is read as it is seen, numbers and English names included', () => {
  same(
    report.rows.map((row) => row.words.map((word) => word.seen).join(' ')),
    [
      'نورة السالم',
      '+966 50 123 4567',
      'noura@example.com',
      'الجوال +966 50 123 4567',
      'الخبرة العملية',
      'بنك الواحة، ٢٠١٧ – ٢٠٢١',
      '٢٠١٤ – ٢٠١٧',
      'مهندسة بيانات منذ 2019 في فريق المدفوعات',
      'الشهادات',
      'AWS Certified 2021',
      'شهادة AWS Certified 2021',
      'IELTS 7.5',
      'Python 3',
      'خبرة في Python 3 و SQL',
    ],
  );
});

test('its plain version has the right number, the right headings and the lines as they are written', () => {
  assert.equal(cv.phone, '+966 50 123 4567');
  same(cv.sections.map((section) => section.title).filter(Boolean), ['الخبرة العملية', 'الشهادات']);
  same(cv.sections.at(-1)!.lines, [
    'AWS Certified 2021',
    'شهادة AWS Certified 2021',
    'IELTS 7.5',
    'Python 3',
    'خبرة في Python 3 و SQL',
  ]);
  same(cv.sections.at(-2)!.lines, [
    'بنك الواحة، ٢٠١٧ – ٢٠٢١',
    '٢٠١٤ – ٢٠١٧',
    'مهندسة بيانات منذ 2019 في فريق المدفوعات',
  ]);
});

test('what is wrong with it is one thing: it is stored back to front', () => {
  assert.deepEqual(
    report.findings.map((finding) => finding.kind),
    ['backwards'],
  );
});

test('headings are recognised with the letters that some fonts store in place of the Arabic ones', () => {
  assert.equal(headingOf('الشھادات'), 'certificates');
  assert.equal(headingOf('الخبرة العملیة'), 'experience');
});
