import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toWords } from '../src/core/words';
import { dice, run, runToLeft } from './page';

const characters = (texts: readonly string[]) => [...texts.join('').replace(/\s/g, '')].sort().join('');

test('every character of the file is in exactly one word, once, whatever the pieces look like', () => {
  const roll = dice(4);
  const vocabulary = [
    'Figma',
    'ship',
    'from',
    'C++',
    '38%',
    'خبرة',
    'بيانات',
    '٢٠٢١',
    '–',
    '\ue18a',
    '\u0000',
    'mara@example.com',
  ];
  for (let round = 0; round < 200; round += 1) {
    const items = Array.from({ length: 1 + Math.floor(roll() * 20) }, () => {
      const text = Array.from(
        { length: 1 + Math.floor(roll() * 4) },
        () => vocabulary[Math.floor(roll() * vocabulary.length)],
      ).join(roll() > 0.3 ? ' ' : '');
      return run(text, Math.round(roll() * 500), Math.round(roll() * 700), { rtl: roll() > 0.6 });
    });
    assert.equal(characters(toWords(items).map((word) => word.stored)), characters(items.map((item) => item.text)));
  }
});

test('a word that a file stores in pieces is one word', () => {
  const words = toWords([run('Prod', 40, 100), run('uct', 60, 100), run('designer', 80, 100)]);
  assert.deepEqual(
    words.map((word) => word.stored),
    ['Product', 'designer'],
  );
});

test('words on two lines, or of two sizes, are never joined', () => {
  assert.equal(toWords([run('Lead', 40, 100), run('designer', 60, 112)]).length, 2);
  assert.equal(toWords([run('Lead', 40, 100, { size: 20 }), run('er', 80, 105, { size: 10 })]).length, 2);
});

test('an icon does not become part of the word beside it', () => {
  const words = toWords([run('\ue218', 40, 100), run('mara@example.com', 45, 100)]);
  assert.deepEqual(
    words.map((word) => word.stored),
    ['\ue218', 'mara@example.com'],
  );
});

test('Arabic stored letter by letter, back to front and as shapes is still read as it is seen', () => {
  // "الخبرة" the way a browser prints it: presentation forms from left to right.
  const shapes = ['ﺓ', 'ﺮ', 'ﺒ', 'ﺨ', 'ﻟ', 'ا'];
  const [word, ...others] = toWords(shapes.map((shape, index) => run(shape, 100 + index * 5, 100, { rtl: true })));
  assert.equal(others.length, 0);
  assert.equal(word.stored, 'ﺓﺮﺒﺨﻟا');
  assert.equal(word.seen, 'الخبرة');
});

test('numbers keep their direction inside a right-to-left word', () => {
  const [word] = toWords([
    run('٪', 100, 100, { rtl: true }),
    run('٦', 105, 100, { rtl: true }),
    run('٢', 110, 100, { rtl: true }),
  ]);
  assert.equal(word.seen, '٦٢٪');
});

test('a letter without a code stays in the word as a hole', () => {
  const [word] = toWords([
    run('ﺓ', 100, 100, { rtl: true }),
    run('ﺭﻮ', 105, 100, { rtl: true }),
    run('\u0000', 115, 100),
  ]);
  assert.equal(word.seen[0], '\u0000');
});

test('Latin words inside an Arabic run are placed from left to right', () => {
  const words = toWords([runToLeft('خبرة في Adobe Photoshop يومياً', 500, 100)]);
  const at = Object.fromEntries(words.map((word) => [word.stored, word.x]));
  assert.ok(at['خبرة'] > at['في']);
  assert.ok(at['في'] > at.Photoshop);
  assert.ok(at.Photoshop > at.Adobe);
  assert.ok(at.Adobe > at['يومياً']);
});
