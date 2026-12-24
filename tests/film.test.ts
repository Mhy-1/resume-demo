import assert from 'node:assert/strict';
import { test } from 'node:test';

import { expose } from '../src/core/expose';
import type { Exposure } from '../src/core/expose';

const [width, height] = [160, 120];

/** A white page with black bars on it, and a dark band with a white bar. */
function page(bars: [number, number, number, number, number][]): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const [x, y, w, h, value] of bars) {
    for (let row = y; row < y + h; row += 1)
      for (let column = x; column < x + w; column += 1)
        pixels.fill(value, (row * width + column) * 4, (row * width + column) * 4 + 3);
  }
  return pixels;
}
const develop = (bars: Parameters<typeof page>[0], words: Exposure['words'], voids: Exposure['voids'] = []) =>
  expose({ pixels: page(bars), width, height, scale: 1, words, voids });
const light = (film: Uint8ClampedArray, x: number, y: number) => film[(y * width + x) * 4 + 1];

test('ink inside a word that a parser gets is on the film as something bright', () => {
  const film = develop([[30, 30, 40, 4, 20]], [{ x: 28, y: 26, width: 44, height: 12, density: 1 }]);
  assert.ok(light(film, 50, 32) > 150);
  assert.ok(light(film, 140, 100) < 60);
});

test('ink that no word covers leaves no trace at all', () => {
  const word = { x: 28, y: 26, width: 44, height: 12, density: 1 };
  assert.deepEqual(
    develop(
      [
        [30, 30, 40, 4, 20],
        [90, 80, 40, 6, 0],
      ],
      [word],
    ),
    develop([[30, 30, 40, 4, 20]], [word]),
  );
});

test('white words on a dark band are found like black words on white', () => {
  const film = develop(
    [
      [20, 20, 100, 24, 10],
      [40, 30, 40, 4, 255],
    ],
    [{ x: 38, y: 24, width: 44, height: 14, density: 1 }],
  );
  assert.ok(light(film, 60, 32) > light(film, 60, 26) + 60);
});

test('what is recognised is brighter than a plain word, and a picture stays darker than the paper', () => {
  const word = (density: number) => develop([[30, 30, 40, 4, 20]], [{ x: 28, y: 26, width: 44, height: 12, density }]);
  assert.ok(light(word(1), 50, 32) > light(word(0.6), 50, 32));
  const film = develop([], [], [{ x: 40, y: 40, width: 60, height: 40 }]);
  const mean = (x0: number, y0: number) =>
    Array.from({ length: 100 }, (_, index) => light(film, x0 + (index % 10), y0 + Math.floor(index / 10))).reduce(
      (sum, value) => sum + value,
      0,
    ) / 100;
  assert.ok(mean(65, 55) < mean(65, 95) / 2);
});

test('the same page always gives the same film', () => {
  const words = [{ x: 28, y: 26, width: 44, height: 12, density: 1 }];
  assert.deepEqual(develop([[30, 30, 40, 4, 20]], words), develop([[30, 30, 40, 4, 20]], words));
});
