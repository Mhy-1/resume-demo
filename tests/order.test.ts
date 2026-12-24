import assert from 'node:assert/strict';
import { test } from 'node:test';

import { examine } from '../src/core/examine';
import type { TextItem } from '../src/core/types';
import { dice, run, runToLeft, shuffled, sourceOf } from './page';

const seenIn = (items: readonly TextItem[]) =>
  examine(sourceOf(items)).rows.map((row) => row.words.map((word) => word.seen).join(' '));

const main = [
  'Led the redesign of checkout',
  'for nine markets at once and',
  'cut the time to pay in half',
  'without a single new screen',
  'and wrote the team handbook',
];
const side = ['Figma', 'Prototyping', 'Spanish', 'Pottery'];
const mainColumn = main.map((text, index) => run(text, 40, 100 + index * 15));
const sideColumn = side.map((text, index) => run(text, 400, 106 + index * 17));
const byHeight = [...mainColumn, ...sideColumn].sort((a, b) => a.y - b.y);

test('a fracture is reported exactly where the stored order and the reading order disagree', () => {
  const roll = dice(9);
  for (let round = 0; round < 120; round += 1) {
    const report = examine(sourceOf(shuffled([...mainColumn, ...sideColumn], roll)));
    const seen = report.rows.flatMap((row) => row.words);
    const expected = report.received
      .slice(1)
      .filter((word, index) => seen[seen.indexOf(report.received[index]) + 1] !== word);
    assert.deepEqual(
      report.breaks.map((jump) => jump.to.id),
      expected.map((word) => word.id),
    );
  }
});

test('no break goes without a finding: "nothing is broken" is said only when nothing is', () => {
  const roll = dice(21);
  const arabic = ['خبرة في تصميم المنتجات', 'لأسواق كثيرة ومختلفة', 'منذ عشر سنوات'].map((text, index) =>
    runToLeft(text, 570, 100 + index * 15),
  );
  const loose = arabic.flatMap((item) =>
    item.text.split(' ').map((text, index) => runToLeft(text, 570 - index * 60, item.y)),
  );
  for (const items of [[...mainColumn, ...sideColumn], loose]) {
    for (let round = 0; round < 60; round += 1) {
      const report = examine(sourceOf(shuffled(items, roll)));
      const kinds = new Set<string>(report.findings.map((finding) => finding.kind));
      for (const { cause } of report.breaks) assert.ok(kinds.has(cause), cause);
      if (!report.findings.length) assert.equal(report.breaks.length, 0);
    }
  }
});

test('two columns stored one after the other are healthy, whichever comes first', () => {
  assert.equal(examine(sourceOf([...mainColumn, ...sideColumn])).breaks.length, 0);
  assert.equal(examine(sourceOf([...sideColumn, ...mainColumn])).breaks.length, 0);
});

test('two columns stored line by line are read across each other, and the page is still read column by column', () => {
  assert.deepEqual(seenIn(byHeight), [...main, ...side]);
  const report = examine(sourceOf(byHeight));
  assert.ok(report.breaks.every((jump) => jump.cause === 'columns'));
  assert.equal(report.findings[0].kind, 'columns');
  assert.equal(report.findings[0].count, report.breaks.length);
});

test('dates at the end of their lines are not a column', () => {
  const jobs = ['Fairlight Payments', 'Halden Bank', 'Osk Studio', 'Northgate School'].flatMap((name, index) => [
    run(name, 40, 100 + index * 40),
    run(`20${10 + index} – 20${11 + index}`, 400, 100 + index * 40),
    run('Product designer for the whole of the time', 40, 115 + index * 40),
  ]);
  const report = examine(sourceOf(jobs));
  assert.equal(report.breaks.length, 0);
  assert.equal(seenIn(jobs)[0], 'Fairlight Payments 2010 – 2011');
});

test('a heading over two columns is read before both', () => {
  const title = run('Mara Ellison, product designer for payments and public services', 40, 40, { size: 16 });
  assert.deepEqual(seenIn([...byHeight, title])[0], title.text);
});

test('a large name is not torn apart where its word space falls on the gutter below it', () => {
  // At 64 points the space after "Evangeline" runs from 360 to 392, exactly above the gutter.
  const name = run('Evangeline Moss', 40, 30, { size: 64 });
  const below = (items: readonly TextItem[]) => items.map((item) => ({ ...item, y: item.y + 20 }));
  const besides = sideColumn.map((item) => ({ ...item, x: 392 }));
  for (const columns of [[...mainColumn, ...besides], [...mainColumn, ...besides].sort((a, b) => a.y - b.y)]) {
    assert.deepEqual(seenIn([name, ...below(columns)]), ['Evangeline Moss', ...main, ...side]);
  }
});

test('a right-to-left page is read from its right column', () => {
  const rightColumn = [
    'خبرة عملية في تصميم المنتجات',
    'لأسواق كثيرة وفرق مختلفة',
    'ومشاريع حكومية وخاصة',
    'خلال عشر سنوات',
  ].map((text, index) => runToLeft(text, 570, 100 + index * 15));
  const leftColumn = ['الأدوات', 'اللغات', 'الهوايات'].map((text, index) => runToLeft(text, 180, 106 + index * 17));
  assert.equal(examine(sourceOf([...rightColumn, ...leftColumn])).breaks.length, 0);
  const crossed = examine(sourceOf([...rightColumn, ...leftColumn].sort((a, b) => a.y - b.y)));
  assert.equal(crossed.rtl, true);
  assert.equal(crossed.rows[0].words[0].seen, 'خبرة');
  assert.ok(crossed.breaks.length > 3);
});

test('a line that mixes Arabic and English is read in the order a person reads it', () => {
  assert.deepEqual(
    seenIn([runToLeft('خبرة في Adobe Photoshop منذ سنوات', 570, 100), runToLeft('وفي مشاريع أخرى', 570, 115)])[0],
    'خبرة في Adobe Photoshop منذ سنوات',
  );
});

test('a line in both scripts may start at either side, and only a third order is a fracture', () => {
  const line = (texts: string[], rtl: boolean) => [
    runToLeft('المهارات والأدوات اليومية', 570, 100),
    ...texts.map((text) =>
      (rtl ? runToLeft : run)(text, { SQL: rtl ? 570 : 40, و: rtl ? 548 : 60, Python: rtl ? 536 : 70 }[text]!, 115),
    ),
  ];
  assert.equal(examine(sourceOf(line(['SQL', 'و', 'Python'], false))).breaks.length, 0);
  assert.equal(examine(sourceOf(line(['SQL', 'و', 'Python'], true))).breaks.length, 0);
  assert.ok(examine(sourceOf(line(['و', 'Python', 'SQL'], true))).breaks.length > 0);
});

test('pages are read one after the other', () => {
  const pages = [letterPage, letterPage];
  const report = examine(sourceOf([run('First page', 40, 700), run('Second page', 40, 40, { page: 1 })], { pages }));
  assert.equal(report.breaks.length, 0);
  assert.deepEqual(
    report.rows.map((row) => row.page),
    [0, 1],
  );
});

test('one line stored out of place is counted as one line, and quoted', () => {
  const [first, second, third, fourth, fifth] = mainColumn;
  const moved = examine(sourceOf([first, third, fourth, second, fifth])).findings;
  assert.deepEqual(
    moved.map(({ kind, count }) => [kind, count]),
    [['order', 1]],
  );
  assert.equal(moved[0].passage[0].text, second.text);
  const last = examine(sourceOf([second, third, fourth, fifth, first])).findings;
  assert.deepEqual(
    last.map(({ kind, count }) => [kind, count]),
    [['order', 1]],
  );
});

const letterPage = { width: 612, height: 792 };
