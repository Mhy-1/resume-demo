import type { Report } from '../core/examine';
import type { Exposure } from '../core/expose';
import { isIcon } from '../core/text';
import { middle, right } from '../core/types';

let worker: Worker | undefined;
let jobs = 0;

/** Develops the film of one page away from the main thread, and paints it on the canvas. */
export async function develop(
  canvas: HTMLCanvasElement,
  picture: string,
  report: Report,
  page: number,
  signal: AbortSignal,
): Promise<void> {
  const image = new Image();
  image.src = picture;
  await image.decode();
  if (signal.aborted) return;

  const sheet = report.source.pages[page];
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const scratch = document.createElement('canvas');
  scratch.width = width;
  scratch.height = height;
  const pen = scratch.getContext('2d', { willReadFrequently: true })!;
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, width, height);
  pen.drawImage(image, 0, 0);
  const { data: pixels } = pen.getImageData(0, 0, width, height);

  const words = exposedWords(report, page);
  const voids = report.source.pictures.filter(
    (box) => box.page === page && box.width * box.height < sheet.width * sheet.height * 0.6,
  );

  worker ??= new Worker(new URL('./film.worker.ts', import.meta.url), { type: 'module' });
  const id = ++jobs;
  const film = await new Promise<Uint8ClampedArray<ArrayBuffer>>((resolve, reject) => {
    worker!.addEventListener('error', reject, { once: true });
    const receive = ({ data }: MessageEvent<{ id: number; film: Uint8ClampedArray<ArrayBuffer> }>) => {
      if (data.id !== id) return;
      worker!.removeEventListener('message', receive);
      resolve(data.film);
    };
    worker!.addEventListener('message', receive);
    worker!.postMessage({ id, pixels, width, height, scale: width / sheet.width, words, voids }, [pixels.buffer]);
  });
  if (signal.aborted) return;
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(new ImageData(film, width, height), 0, 0);
}

/**
 * Where to look for ink. A word is placed by its share of the run it is in, so its box can be a
 * little off. Neighbours meet in the middle of the gap between them, and no letter falls between.
 */
function exposedWords(report: Report, page: number): Exposure['words'] {
  const known = new Set(report.recognised.flatMap((fact) => fact.words));
  const loose = new Set(
    report.findings.filter((finding) => finding.kind === 'letters').flatMap((finding) => finding.words),
  );
  const words = report.received.filter((word) => word.page === page && !isIcon(word.stored));
  const edges = words.map((word) => ({ start: word.x - 1, end: right(word) + 1 }));

  words.slice(1).forEach((word, index) => {
    const before = words[index];
    if (Math.abs(middle(before) - middle(word)) > word.size * 0.4) return;
    const [left, next] = before.x < word.x ? [index, index + 1] : [index + 1, index];
    const gap = words[next].x - right(words[left]);
    if (gap < word.size) edges[left].end = edges[next].start = right(words[left]) + gap / 2;
  });
  return words.map((word, index) => ({
    x: edges[index].start,
    y: word.y,
    width: edges[index].end - edges[index].start,
    height: word.height,
    density: known.has(word) ? 1 : loose.has(word) ? 0.55 : word.size > 30 ? 0.9 : 0.76,
  }));
}
