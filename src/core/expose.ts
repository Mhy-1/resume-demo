import type { Box } from './types';

export interface Exposure {
  /** Pixels of the page as red, green, blue and alpha, the way a canvas gives them. */
  readonly pixels: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  /** Pixels to a point. */
  readonly scale: number;
  /** What a parser receives, and how clearly: 1 for what it recognises, less for plain words. */
  readonly words: readonly (Box & { readonly density: number })[];
  /** Pictures. No word comes out of them, so they stay dark. */
  readonly voids: readonly Box[];
}

/**
 * Develops the film. The image is made from the ink of the real page, and only from ink inside a
 * word that a parser receives, so whatever a parser does not get cannot appear on the film.
 */
export function expose({ pixels, width: w, height: h, scale, words, voids }: Exposure): Uint8ClampedArray {
  const count = w * h;
  const bone = inkOf(pixels, w, h, scale, words);

  const s = w / 1236;
  const near = blur(bone, w, h, 3 * s);
  const wide = blur(bone, w, h, 6 * s);
  const flesh = blur(bone, w, h, 17 * s);
  const cloud = blur(bone, w, h, 54 * s);
  const fibre = blur(noise(count, 7), w, h, 1.6 * s);
  const clump = blur(noise(count, 5), w, h, 4 * s);
  const mottle = blur(noise(count, 3), w, h, 0.8 * s);
  const drift = blur(noise(count, 11), w, h, 26 * s);

  const film = new Uint8ClampedArray(count * 4);
  for (let y = 0, i = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1, i += 1) {
      const b = bone[i];
      // Bone is a tube: a ray crosses the most of it at the wall, and the least through the marrow.
      const wall = Math.min(1, (Math.max(0, b - near[i]) * 1.5 + Math.max(0, b - wide[i]) * 0.7) * 1.25);
      const mesh = 1 - Math.min(1, Math.abs(fibre[i]) * 9);
      const marrow = 0.38 + 0.2 * mesh + 0.5 * clump[i];
      const solid = b * (marrow + (1.04 - marrow) * wall);

      const edge = Math.min(x, y, w - 1 - x, h - 1 - y) / s;
      const paper =
        0.078 +
        0.045 * Math.sin(Math.PI * Math.min(1, (y / h) * 1.15)) * Math.sin((Math.PI * x) / w) +
        0.6 * drift[i] +
        0.06 * Math.exp(-edge / 1.6) +
        0.025 * Math.exp(-edge / 14);
      const tissue = 0.62 * Math.min(0.42, flesh[i]) + 0.85 * Math.min(0.24, cloud[i]);

      let light = paper + tissue * (1 - 0.75 * b) + 0.28 * near[i] * (1 - b) + solid;
      for (const box of voids) {
        const depth =
          Math.min(
            x - box.x * scale,
            (box.x + box.width) * scale - x,
            y - box.y * scale,
            (box.y + box.height) * scale - y,
          ) / s;
        if (depth > 0) light *= 1 - 0.86 * Math.min(1, depth / 3);
      }
      // Film runs out of silver before it runs out of light.
      if (light > 0.8) light = 0.8 + (1 - Math.exp((0.8 - light) * 4)) * 0.2;
      light += mottle[i] * (0.03 + 0.17 * Math.sqrt(Math.max(0, light)) * (1.15 - light));
      light = Math.max(0, Math.min(1, light));

      const j = i * 4;
      film[j] = 4 + 236 * light * (0.94 + 0.06 * light);
      film[j + 1] = 5 + 241 * light * (0.985 + 0.015 * light);
      film[j + 2] = 6 + 243 * light;
      film[j + 3] = 255;
    }
  }
  return film;
}

/** How much each pixel differs from the paper behind its word, so that light text on a dark band counts too. */
export function inkOf(
  pixels: Uint8ClampedArray,
  w: number,
  h: number,
  scale: number,
  words: Exposure['words'],
): Float32Array {
  const ink = new Float32Array(w * h);
  const light = (i: number) => (pixels[i * 4] * 0.299 + pixels[i * 4 + 1] * 0.587 + pixels[i * 4 + 2] * 0.114) / 255;
  for (const word of words) {
    const x0 = Math.max(0, Math.floor(word.x * scale));
    const x1 = Math.min(w, Math.ceil((word.x + word.width) * scale));
    const y0 = Math.max(0, Math.floor((word.y - word.height * 0.08) * scale));
    const y1 = Math.min(h, Math.ceil((word.y + word.height * 1.12) * scale));
    if (x1 <= x0 || y1 <= y0) continue;

    let paper = 0;
    for (let x = x0; x < x1; x += 1) paper += light(y0 * w + x);
    paper /= x1 - x0;
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const i = y * w + x;
        ink[i] = Math.max(ink[i], Math.abs(paper - light(i)) * word.density);
      }
    }
  }
  return ink;
}

/** The same grain every time, so that a film looks like itself. */
function noise(count: number, seed: number): Float32Array {
  const values = new Float32Array(count);
  let state = Math.imul(seed, 2654435761) >>> 0;
  for (let i = 0; i < count; i += 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    values[i] = (state >>> 0) / 4294967295 - 0.5;
  }
  return values;
}

/** Two box passes each way come close to a gaussian, and unlike canvas filters look the same in every browser. */
function blur(source: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const reach = Math.max(1, Math.round(sigma));
  const a = Float32Array.from(source);
  const b = new Float32Array(source.length);
  for (let time = 0; time < 2; time += 1) {
    average(a, b, w, h, reach, 1, w);
    average(b, a, h, w, reach, w, 1);
  }
  return a;
}

function average(
  from: Float32Array,
  to: Float32Array,
  length: number,
  lines: number,
  reach: number,
  step: number,
  stride: number,
) {
  const share = 1 / (2 * reach + 1);
  for (let line = 0; line < lines; line += 1) {
    const start = line * stride;
    const first = from[start];
    const last = from[start + (length - 1) * step];
    let sum = first * (reach + 1);
    for (let i = 0; i < reach; i += 1) sum += from[start + Math.min(i, length - 1) * step];
    for (let i = 0; i < length; i += 1) {
      sum +=
        (i + reach < length ? from[start + (i + reach) * step] : last) -
        (i > reach ? from[start + (i - reach - 1) * step] : first);
      to[start + i * step] = sum * share;
    }
  }
}
