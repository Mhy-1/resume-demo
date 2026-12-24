/**
 * Prints the sample CVs to PDF, then takes from each file what the site shows before a PDF reader is
 * loaded: its text items, read by the same reader a visitor's file goes through, and a picture of the page.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { chromium } from '@playwright/test';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { readPdf } from '../src/readers/pdf-source';
import { phoneBadge, samplePages } from './pages';

const root = join(import.meta.dirname, '..');
const origin = 'http://samples.test';
const pictureWidth = 1500;
mkdirSync(join(root, 'public/samples'), { recursive: true });
mkdirSync(join(root, 'src/samples'), { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ deviceScaleFactor: 4 });
const served = new Map<string, Buffer | string>([['/phone.html', phoneBadge]]);
await context.route(`${origin}/**`, (route) => {
  const { pathname } = new URL(route.request().url());
  const body = served.get(pathname) ?? readFileSync(join(root, pathname));
  const type = pathname.endsWith('.mjs')
    ? 'text/javascript'
    : pathname.endsWith('.html')
      ? 'text/html'
      : 'application/octet-stream';
  return route.fulfill({ body, contentType: type });
});

const page = await context.newPage();
const open = async (path: string) => {
  await page.goto(origin + path);
  await page.evaluate(() => document.fonts.ready);
};

await open('/phone.html');
served.set('/phone.png', await page.locator('div').screenshot({ omitBackground: true }));

for (const sample of samplePages) {
  served.set(`/${sample.name}.html`, sample.html);
  await open(`/${sample.name}.html`);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  writeFileSync(join(root, `public/samples/${sample.name}.pdf`), pdf);

  const source = await readPdf(await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise, OPS);
  writeFileSync(join(root, `src/samples/${sample.name}.json`), `${JSON.stringify(source)}\n`);

  served.set(`/${sample.name}.pdf`, pdf);
  const picture = await page.evaluate(
    async ({ url, library, width }) => {
      const pdfjs = await import(/* @vite-ignore */ library);
      pdfjs.GlobalWorkerOptions.workerSrc = library.replace('pdf.mjs', 'pdf.worker.mjs');
      const sheet = await (await pdfjs.getDocument({ url }).promise).getPage(1);
      const canvas = document.createElement('canvas');
      const viewport = sheet.getViewport({ scale: width / sheet.getViewport({ scale: 1 }).width });
      canvas.width = width;
      canvas.height = Math.round(viewport.height);
      await sheet.render({ canvas, viewport }).promise;
      return canvas.toDataURL('image/webp', 0.86).split(',')[1];
    },
    {
      url: `${origin}/${sample.name}.pdf`,
      library: `${origin}/node_modules/pdfjs-dist/build/pdf.mjs`,
      width: pictureWidth,
    },
  );
  writeFileSync(join(root, `src/samples/${sample.name}.webp`), Buffer.from(picture, 'base64'));
}
await browser.close();
