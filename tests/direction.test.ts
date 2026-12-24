import assert from 'node:assert/strict';
import { test } from 'node:test';

import { examine } from '../src/core/examine';
import { rebuild } from '../src/core/plain';
import type { TextItem } from '../src/core/types';
import { run, runToLeft, sourceOf } from './page';

const arabicPage = ['مهندسة بيانات في الرياض', 'خبرة طويلة في المدفوعات', 'تعمل مع فرق كثيرة'];
const englishPage = ['Data engineer in Riyadh', 'Long experience in payments', 'Works with many teams'];

/**
 * A line as it is seen, from left to right, with the place of every word in the file. "2|1|0" is a
 * line that is stored from right to left.
 */
function lineOf(seen: readonly string[], order: readonly number[], y = 200): TextItem[] {
  let x = 200;
  const placed = seen.map((text) => {
    const item = run(text, x, y, { rtl: /[\u0600-\u06ff]/.test(text) });
    x += item.width + 3;
    return item;
  });
  return order.map((index) => placed[index]);
}

const around = (rtl: boolean) =>
  rtl
    ? arabicPage.map((text, index) => runToLeft(text, 560, 40 + index * 15))
    : englishPage.map((text, index) => run(text, 40, 40 + index * 15));

const read = (rtl: boolean, line: readonly TextItem[]) => {
  const report = examine(sourceOf([...around(rtl), ...line]));
  assert.equal(report.rtl, rtl);
  return {
    text: report.rows
      .at(-1)!
      .words.map((word) => word.seen)
      .join(' '),
    breaks: report.breaks.length,
  };
};

/** What is shown from left to right, and the order in which a person reads it, as places in it. */
const shown: [string, string[], number[]][] = [
  ['a telephone number', ['+966', '50', '123', '4567'], [0, 1, 2, 3]],
  ['a local number', ['050', '123', '4567'], [0, 1, 2]],
  ['a number in brackets', ['+1', '(503)', '555-0132'], [0, 1, 2]],
  ['a version', ['Python', '3'], [0, 1]],
  ['a result', ['IELTS', '7.5'], [0, 1]],
  ['a certificate', ['AWS', 'Certified', '2021'], [0, 1, 2]],
  ['an e-mail address', ['noura@example.com'], [0]],
  ['a web address and a number', ['github.com/noura', '2024'], [0, 1]],
  ['a single Latin word', ['Figma'], [0]],
  ['a range of years, Western', ['2017', '–', '2021'], [0, 1, 2]],
  ['a telephone number after its label', ['+966', '50', '123', '4567', 'الجوال'], [4, 0, 1, 2, 3]],
  ['a certificate after its label', ['AWS', 'Certified', '2021', 'شهادة'], [3, 0, 1, 2]],
  ['a version between Arabic words', ['متقدم', '3', 'Python', 'لغة'], [3, 2, 1, 0]],
  ['a version kept together between Arabic words', ['متقدم', 'Python', '3', 'لغة'], [3, 1, 2, 0]],
  ['an address after its label', ['noura@example.com', 'البريد'], [1, 0]],
  ['a range of years, right to left', ['٢٠٢١', '–', '٢٠١٧'], [2, 1, 0]],
  ['a year after a name', ['2021', 'سنا', 'مدفوعات'], [2, 1, 0]],
  ['a range of years after a name', ['٢٠٢١', '–', '٢٠١٧', 'الواحة', 'بنك'], [4, 3, 2, 1, 0]],
];

test('a line stored in the order it is read has no break, on an Arabic page and on an English one', () => {
  for (const rtl of [true, false]) {
    for (const [name, words, order] of shown) {
      // Numbers alone from right to left are not a way of writing on a page read from the left.
      if (!rtl && name === 'a range of years, right to left') continue;
      const expected = order.map((index) => words[index]).join(' ');
      assert.deepEqual(
        read(rtl, lineOf(words, order)),
        { text: expected, breaks: 0 },
        `${name}, ${rtl ? 'Arabic' : 'English'} page`,
      );
    }
  }
});

test('numbers that an English page stores the wrong way round are still a fracture', () => {
  assert.deepEqual(read(false, lineOf(['2017', '–', '2021'], [2, 1, 0])), { text: '2017 – 2021', breaks: 3 });
  assert.equal(read(false, lineOf(['Call', '+1', '503', '555'], [0, 3, 2, 1])).text, 'Call +1 503 555');
});

test('on a page stored back to front the order of the file is no witness, so the writing decides', () => {
  // Every line of such a page is stored from left to right, letter by letter.
  const turned = (text: string, y: number) => {
    let x = 560;
    const letters = [...text].flatMap((letter) => {
      x -= letter === ' ' ? 3 : 5;
      return letter === ' ' ? [] : [run(letter, x, y, { rtl: true })];
    });
    return letters.reverse();
  };
  const page = arabicPage.flatMap((text, index) => turned(text, 40 + index * 15));
  const seen = (words: string[]) => {
    const report = examine(
      sourceOf([
        ...page,
        ...lineOf(
          words,
          words.map((_, index) => index),
        ),
      ]),
    );
    return report.rows
      .at(-1)!
      .words.map((word) => word.seen)
      .join(' ');
  };
  assert.equal(seen(['٢٠٢١', '–', '٢٠١٧']), '٢٠١٧ – ٢٠٢١');
  assert.equal(seen(['+966', '50', '123', '4567']), '+966 50 123 4567');
  assert.equal(seen(['050', '123', '4567']), '050 123 4567');
  assert.equal(seen(['٠١٣٢', '٠٠٠', '٠١١']), '٠١١ ٠٠٠ ٠١٣٢');
  assert.equal(seen(['Python', '3']), 'Python 3');
  assert.equal(seen(['AWS', 'Certified', '2021']), 'AWS Certified 2021');
});

test('the telephone number of an Arabic CV reaches the plain version as it is written', () => {
  const cv = rebuild(
    examine(
      sourceOf([
        runToLeft('نورة السالم', 560, 20, { size: 24 }),
        ...lineOf(['+966', '50', '123', '4567'], [0, 1, 2, 3], 60),
        runToLeft('الخبرة العملية', 560, 90, { font: 'bold' }),
        runToLeft('مهندسة بيانات في بنك لسنوات طويلة', 560, 106),
      ]),
    ),
  );
  assert.equal(cv.phone, '+966 50 123 4567');
});
