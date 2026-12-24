import assert from 'node:assert/strict';
import { test } from 'node:test';

import { examine } from '../src/core/examine';
import { typeset } from '../src/core/typeset';
import type { Block, Run } from '../src/core/typeset';
import type { TextItem } from '../src/core/types';
import { toWords } from '../src/core/words';
import { dice } from './page';

const sheet = { width: 400, height: 500, margin: 50 };
const measure = (text: string, size: number) => text.length * size * 0.5;
const run = (text: string, bold = false): Run => ({ text, size: 10, bold });
const paragraph = (runs: readonly Run[], extra: Partial<Extract<Block, { kind: 'text' }>> = {}): Block => ({
  kind: 'text',
  runs,
  rtl: false,
  ...extra,
});
const set = (blocks: readonly Block[], pages?: number) =>
  typeset(blocks, sheet, measure, 'docx', pages ? { pages, letters: Infinity } : undefined);
const words = (blocks: readonly Block[]) => toWords(set(blocks).source.items).map((word) => word.stored);
const right = (item: TextItem) => item.x + item.width;

test('the words on the page are the words of the file, whatever runs, tabs and line ends do to them', () => {
  const roll = dice(33);
  const pieces = ['manage', 'ment', 'Company', '2019', ' ', ' ', '  ', '\t', '\t', '\n', '–', 'a', 'interaction'];
  for (let round = 0; round < 600; round += 1) {
    const runs = Array.from({ length: 1 + Math.floor(roll() * 14) }, () =>
      run(pieces[Math.floor(roll() * pieces.length)], roll() > 0.5),
    );
    const extra = {
      ...(roll() > 0.5 ? { endStop: 60 + roll() * 260 } : {}),
      align: (['start', 'center', 'end'] as const)[Math.floor(roll() * 3)],
      bullet: roll() > 0.7,
    };
    const text = runs.map((part) => part.text).join('');
    assert.deepEqual(words([paragraph(runs, extra)]), text.split(/\s+/).filter(Boolean), JSON.stringify([text, extra]));
  }
});

test('a date in two runs after a tab ends at the stop, and its halves stand side by side', () => {
  const { items } = set([
    paragraph([run('Halden Bank\t'), run('2017 – ', true), run('2021')], { endStop: 300 }),
  ]).source;
  assert.deepEqual(
    items.map((item) => item.text),
    ['Halden', 'Bank', '2017', '–', '2021'],
  );
  for (const [index, item] of items.slice(1).entries()) assert.ok(item.x > right(items[index]), 'the words overlap');
  assert.equal(right(items[4]), 350);
  assert.equal(items[0].x, 50);
});

test('a phrase in the other script keeps its own direction, also when it is in several runs', () => {
  const arabic = set([paragraph([run('خبرة في Adobe '), run('Photoshop', true), run(' يومياً')], { rtl: true })]);
  const at = Object.fromEntries(arabic.source.items.map((item) => [item.text, item.x]));
  assert.ok(at['خبرة'] > at['في'] && at['في'] > at.Photoshop && at.Photoshop > at.Adobe && at.Adobe > at['يومياً']);
  for (const [text, rtl] of [
    ['خبرة في Adobe Photoshop يومياً', true],
    ['Speaks العربية الفصحى every day', false],
  ] as const) {
    const runs = text.split(/(?<= )/).map((part, index) => run(part, index % 2 === 0));
    assert.equal(examine(set([paragraph(runs, { rtl })]).source).breaks.length, 0, text);
  }
});

test('a date that fits after a right tab stays on its line, whatever its width is made of', () => {
  const roll = dice(77);
  for (let round = 0; round < 6000; round += 1) {
    const factor = 0.3 + roll() * 0.4;
    const fractional = (text: string, size: number) =>
      [...text].reduce((sum, letter) => sum + (0.1 + ((letter.charCodeAt(0) * 7) % 13) / 17) * size * factor, 0);
    const wide = { width: 300 + roll() * 400, height: 700, margin: 30 + roll() * 20 };
    const parts = [run('2017 – ', roll() > 0.5), run('2021', roll() > 0.5)];
    const block = paragraph([run('Halden Bank\t'), ...parts], { endStop: 1000 });
    const { items } = typeset([block], wide, fractional, 'docx').source;
    assert.equal(new Set(items.map((item) => item.y)).size, 1, `split in round ${round}`);
  }
});

test('a tab always leaves a gap that can be seen', () => {
  assert.deepEqual(words([paragraph([run('Company\t 2019')], { endStop: 40 })]), ['Company', '2019']);
  // Seven characters of five points end at 35, one point before the stop at 36.
  assert.deepEqual(words([paragraph([run('Company\t2019')])]), ['Company', '2019']);
});

test('long text after an ordinary tab starts on the line of the tab and wraps word by word', () => {
  for (const label of ['•', 'Tools:']) {
    const { items } = set([paragraph([run(`${label}\t${'Figma and SQL '.repeat(12)}`)])]).source;
    const [first, second] = items;
    assert.equal(first.text, label);
    assert.equal(second.y, first.y, `${label} is alone on its line`);
    assert.ok(new Set(items.map((item) => item.y)).size > 2);
    assert.ok(items.every((item) => right(item) <= 350.01));
  }
});

test('a number stays behind the word it follows, as Word and browsers set it', () => {
  for (const [text, rtl, order] of [
    ['IELTS 7.5', true, ['IELTS', '7.5']],
    ['شهادة AWS Certified 2021', true, ['AWS', 'Certified', '2021', 'شهادة']],
    ['خبرة في Python 3 و SQL', true, ['SQL', 'و', 'Python', '3', 'في', 'خبرة']],
    ['بنك الواحة 2017 – 2021', true, ['2021', '–', '2017', 'الواحة', 'بنك']],
    ['Speaks العربية 2021 daily', false, ['Speaks', '2021', 'العربية', 'daily']],
  ] as const) {
    const { source } = set([paragraph([run(text)], { rtl })]);
    const shown = [...source.items].sort((a, b) => a.x - b.x).map((item) => item.text);
    assert.deepEqual(shown, order, text);
    assert.equal(examine(source).breaks.length, 0, text);
  }
});

test('a paragraph without end is cut at the limit of letters, before it is set', () => {
  let measured = 0;
  const counting = (text: string, size: number) => {
    measured += text.length;
    return measure(text, size);
  };
  const huge = paragraph([run('word '.repeat(400_000)), run('after')]);
  const { source, more } = typeset([huge, huge], sheet, counting, 'docx', { pages: 8, letters: 50_000 });
  assert.equal(more, true);
  assert.equal(source.pages.length, 8);
  assert.ok(measured <= 50_000);
  assert.equal(typeset([paragraph([run('short')])], sheet, measure, 'docx', { pages: 8, letters: 5 }).more, false);
});

test('a paragraph in hundreds of thousands of runs is only a long paragraph', () => {
  const runs = Array.from({ length: 300_000 }, () => run('a '));
  const { source, more } = typeset([paragraph(runs)], sheet, measure, 'docx', { pages: 8, letters: 200_000 });
  assert.equal(more, true);
  assert.equal(source.pages.length, 8);
});

test('a paragraph that opens with a tab and a space is an ordinary paragraph', () => {
  assert.deepEqual(words([paragraph([run('\t '), run('Skills')], { endStop: 300 })]), ['Skills']);
});

test('a word in two runs is never cut at the end of a line', () => {
  const blocks = [paragraph([run(`${'word '.repeat(10)}manage`), run('ments', true), run(' of teams')])];
  assert.ok(words(blocks).includes('managements'));
});

test('sizes that no page has cannot make pages without end', () => {
  const started = performance.now();
  const tall: Block = { kind: 'picture', width: 100, height: 1e15 };
  const { source, more } = set([tall, paragraph([run('After')]), tall], 8);
  assert.ok(source.pages.length <= 8);
  assert.ok(source.pictures.every((picture) => picture.height <= sheet.height));
  assert.equal(more, false);
  assert.ok(performance.now() - started < 500);
});

test('setting stops at the page limit and says that there is more', () => {
  const lines = Array.from({ length: 5000 }, (_, index) => paragraph([run(`line ${index}`)]));
  const { source, more } = set(lines, 8);
  assert.equal(source.pages.length, 8);
  assert.equal(more, true);
  assert.ok(source.items.length < 1000);
  assert.ok(source.items.every((item) => item.page < 8));
});
