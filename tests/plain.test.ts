import assert from 'node:assert/strict';
import { test } from 'node:test';

import { examine } from '../src/core/examine';
import { outline } from '../src/core/docx-write';
import { rebuild } from '../src/core/plain';
import type { TextItem } from '../src/core/types';
import { run, sourceOf } from './page';

const lines = (texts: readonly string[], x: number, y: number, extra: Partial<TextItem> = {}) =>
  texts.map((text, index) => run(text, x, y + index * 14, extra));
const rebuilt = (items: readonly TextItem[]) => rebuild(examine(sourceOf(items)));

const page = [
  run('Mara Ellison', 40, 40, { size: 30, font: 'display' }),
  run('Product designer', 40, 76, { size: 14 }),
  run('E X P E R I E N C E', 40, 110, { font: 'bold' }),
  run('Halden Bank', 40, 126, { font: 'bold' }),
  run('2017 – 2021', 300, 126),
  ...lines(['Led user research and interaction', 'design for loans.', 'Ran tests with 140 people.'], 40, 142),
  run('Contact', 420, 110, { font: 'bold' }),
  ...lines(['mara@example.com', 'Portland, Oregon'], 420, 131),
  run('Tools', 420, 180, { font: 'bold' }),
  ...lines(['Figma', 'SQL', 'Swift'], 420, 197),
].sort((a, b) => a.y - b.y);

test('a fractured page is rebuilt in the order a person reads it, with its headings and lists', () => {
  assert.deepEqual(rebuilt(page), {
    rtl: false,
    name: 'Mara Ellison',
    headline: 'Product designer',
    phone: '',
    email: 'mara@example.com',
    links: 'Portland, Oregon',
    sections: [
      {
        title: 'Experience',
        lines: [
          'Halden Bank, 2017 – 2021',
          'Led user research and interaction design for loans.',
          'Ran tests with 140 people.',
        ],
      },
      { title: 'Tools', lines: ['Figma, SQL, Swift'] },
    ],
  });
});

test('no readable word is lost, with headings or without a single one', () => {
  const loose = page.filter((item) => !/^(E X|Contact|Tools)/.test(item.text));
  for (const items of [page, loose]) {
    const text = outline(rebuilt(items))
      .map((line) => line.text)
      .join(' ')
      .toLowerCase();
    for (const word of items.flatMap((item) => (item.text.startsWith('E X') ? ['experience'] : item.text.split(' ')))) {
      if (word !== 'Contact') assert.ok(text.includes(word.toLowerCase()), word);
    }
  }
});

test('icons are left out and a phone number that is not in the text is left for its owner', () => {
  const cv = rebuilt([...page, run('\ue18a\ue18a\ue18a', 520, 197)]);
  assert.equal(cv.phone, '');
  assert.ok(!/\p{Co}/u.test(JSON.stringify(cv)));
});

test('an unknown heading that is set like the known ones opens a section too', () => {
  const heading = { size: 13, font: 'bold' };
  const cv = rebuilt([
    run('Mara Ellison', 40, 40, { size: 24 }),
    run('Experience', 40, 80, heading),
    run('Designer at a bank for six years.', 40, 96),
    run('Education', 40, 130, heading),
    run('A degree in graphic design.', 40, 146),
    run('Boats I have built', 40, 180, heading),
    run('Two dinghies and a canoe.', 40, 196),
  ]);
  assert.deepEqual(
    cv.sections.map((section) => section.title),
    ['Experience', 'Education', 'Boats I have built'],
  );
});

test('the telephone and e-mail of a referee stay with the referee', () => {
  const cv = rebuilt([
    run('Mara Ellison', 40, 40, { size: 24 }),
    run('Experience', 40, 80, { font: 'bold' }),
    run('Designer at a bank for six years.', 40, 96),
    run('References', 40, 130, { font: 'bold' }),
    run('Sam Rivera, Halden Bank', 40, 146),
    run('+1 (503) 555-0177, sam@example.com', 40, 162),
  ]);
  assert.deepEqual([cv.phone, cv.email, cv.links], ['', '', '']);
  assert.ok(cv.sections.at(-1)!.lines.join(' ').includes('+1 (503) 555-0177, sam@example.com'));
});

test('contact details are taken from the top of the page and from the contact section', () => {
  const top = rebuilt([
    run('Mara Ellison', 40, 40, { size: 24 }),
    run('mara@example.com', 40, 70),
    run('Experience', 40, 100, { font: 'bold' }),
    run('Designer, write to press@example.com', 40, 116),
  ]);
  assert.equal(top.email, 'mara@example.com');
  assert.ok(top.sections[0].lines[0].includes('press@example.com'));
  assert.equal(rebuilt(page).email, 'mara@example.com');
});

test('contact details in the footer of a Word file belong to the owner of the file', () => {
  const cv = rebuilt([
    run('Mara Ellison', 40, 40, { size: 24 }),
    run('Experience', 40, 80, { font: 'bold' }),
    run('Designer at a bank for six years.', 40, 96),
    run('+1 (503) 555-0132', 40, 740, { part: 'footer' }),
  ]);
  assert.equal(cv.phone, '+1 (503) 555-0132');
  assert.ok(!cv.sections[0].lines.join(' ').includes('555'));
});

test('other words of a footer stay at the end, and are never the name or the role', () => {
  const footer = (text: string, x: number, size = 10) => run(text, x, 740, { part: 'footer', size });
  const cv = rebuilt([
    run('Mara Ellison', 40, 40, { size: 24 }),
    run('mara@example.com', 40, 70),
    run('Experience', 40, 100, { font: 'bold' }),
    run('Designer at a bank for six years.', 40, 116),
    footer('Confidential, page 1', 40, 30),
    footer('+1 (503) 555-0132', 430),
  ]);
  assert.deepEqual([cv.name, cv.headline, cv.phone], ['Mara Ellison', '', '+1 (503) 555-0132']);
  assert.deepEqual(cv.sections, [
    { title: 'Experience', lines: ['Designer at a bank for six years.'] },
    { title: '', lines: ['Confidential, page 1'] },
  ]);
});

test('an address that is in the body and in the footer is listed once, and a footer loses no more than that', () => {
  const footer = (text: string, x: number) => run(text, x, 740, { part: 'footer' });
  const cv = rebuilt([
    run('Mara Ellison', 40, 40, { size: 24 }),
    run('mara@example.com, maraellison.example', 40, 70),
    run('Experience', 40, 100, { font: 'bold' }),
    run('Designer at a bank for six years.', 40, 116),
    footer('Page 1 | mara@example.com | MaraEllison.example | Confidential', 40),
  ]);
  assert.deepEqual([cv.email, cv.links], ['mara@example.com', 'maraellison.example']);
  assert.deepEqual(cv.sections.at(-1), { title: '', lines: ['Page 1 | Confidential'] });
});
