import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test as base } from '@playwright/test';
import type { Page } from '@playwright/test';

import { readDocx } from '../../src/core/docx-read';

const sample = (name: string) => join(import.meta.dirname, `../../public/samples/${name}.pdf`);
const developed = (page: Page) => page.locator('.image[data-developed]');
const film = (page: Page) => page.getByRole('slider');

/** An error in the console fails the test it happens in, unless the test is about that error. */
const test = base.extend<{ expected: RegExp; quietConsole: undefined }>({
  expected: [/(?!)/, { option: true }],
  quietConsole: [
    async ({ page, expected }, use) => {
      const problems: string[] = [];
      page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
      page.on('pageerror', (error) => problems.push(error.message));
      await use(undefined);
      expect(problems.filter((problem) => !expected.test(problem))).toEqual([]);
    },
    { auto: true },
  ],
});

/** The readers are fetched when nothing else happens. After that the site needs no network. */
const readersAreHere = (page: Page) =>
  expect(page.locator('html')).toHaveAttribute('data-readers', 'here', { timeout: 20_000 });

const putOn = (page: Page, name: string, mimeType: string, buffer: Buffer) =>
  page.locator('input[type=file]').setInputFiles({ name, mimeType, buffer });

test('the main path: read the fracture, slide the film, follow a finding, see the plain page healthy', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.passage')).toHaveText(
    /Cut checkout drop-off from 38% to Pottery, sea swimming 21% in two quarters\./,
  );
  await developed(page).waitFor();

  await film(page).focus();
  await page.keyboard.press('Home');
  await expect(film(page)).toHaveAttribute('aria-valuetext', 'The film is off the page.');
  await page.keyboard.press('End');
  await expect(film(page)).toHaveAttribute(
    'aria-valuetext',
    /covers 100% of the page\. Under it, 174 words come through and the order breaks 26 times/,
  );
  await page.keyboard.press('ArrowRight');
  await expect(film(page)).toHaveAttribute('aria-valuenow', '95');

  await page.getByRole('button', { name: /phone numbers in the text/ }).click();
  await expect(page.getByText('If the number is in it, a parser never sees it.')).toBeVisible();
  await expect(page.locator('.focus')).toBeAttached();

  await page.getByRole('button', { name: 'Plain', exact: true }).click();
  await expect(page.getByText('Nothing is broken.', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Nothing is broken' })).toBeAttached();
});

test('the film follows the pointer, and its image stays on the page', async ({ page }) => {
  await page.goto('/');
  await developed(page).waitFor();
  await expect(film(page)).toHaveAttribute('aria-valuenow', '47');
  const image = page.locator('.image');
  const before = await image.boundingBox();
  const clip = (await page.locator('.clip').boundingBox())!;
  await page.mouse.move(clip.x + 10, clip.y + 40);
  await page.mouse.down();
  await page.mouse.move(clip.x - 190, clip.y + 60, { steps: 8 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  await expect.poll(async () => Number(await film(page).getAttribute('aria-valuenow'))).toBeGreaterThan(70);
  const after = await image.boundingBox();
  expect(Math.abs(after!.x - before!.x)).toBeLessThan(1);
});

test('a CV is read without the network: the page is offline before the file is chosen', async ({ page, context }) => {
  await page.goto('/');
  await developed(page).waitFor();
  await readersAreHere(page);

  const requests: string[] = [];
  page.on('request', (request) => !request.url().startsWith('blob:') && requests.push(request.url()));
  await context.setOffline(true);
  await putOn(page, 'my-cv.pdf', 'application/pdf', readFileSync(sample('designed')));
  await expect(page.locator('.lead')).toContainText('my-cv.pdf');
  await expect(page.locator('.findings li')).toHaveCount(4);
  await expect(page.locator('.count').first()).toHaveText('26');
  await developed(page).waitFor();
  await putOn(
    page,
    'my-cv.txt',
    'text/plain',
    Buffer.from('Mara Ellison\nmara@example.com\nExperience\nHalden Bank 2017 - 2021'),
  );
  await expect(page.locator('.lead')).toContainText('my-cv.txt');
  await expect(page.getByText('Nothing is broken.', { exact: true })).toBeVisible();
  expect(requests).toEqual([]);
});

test('a file dropped anywhere on the page is put on the light box', async ({ page }) => {
  await page.goto('/');
  await developed(page).waitFor();
  const carried = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(
      new File(['Mara Ellison\nExperience\nHalden Bank 2017 - 2021'], 'dropped.txt', { type: 'text/plain' }),
    );
    return data;
  });
  await page.dispatchEvent('h1', 'dragenter', { dataTransfer: carried });
  await expect(page.getByText('Drop it on the light box')).toBeVisible();
  await page.dispatchEvent('h1', 'drop', { dataTransfer: carried });
  await expect(page.locator('.lead')).toContainText('dropped.txt');
  await expect(page.getByText('Drop it on the light box')).toBeHidden();
});

test('a finding on the second page turns to it, and the film stays on the place', async ({ page, browser }) => {
  const printer = await browser.newPage();
  await printer.setContent(
    `<style>body{font:16px Helvetica;margin:0}</style><h1>Sam Rivera</h1><p>sam@example.com, +1 (503) 555-0177</p>
     <p style="break-before:page;letter-spacing:.4em">EDUCATION</p><p>BSc Statistics, 2009</p>`,
  );
  const file = await printer.pdf({ format: 'Letter', margin: { left: '1in', top: '1in' } });
  await printer.close();
  await page.goto('/');
  await putOn(page, 'two-pages.pdf', 'application/pdf', file);
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: /heading comes out as loose letters/ }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await developed(page).waitFor();
  await page.waitForTimeout(2300);
  await expect(page.locator('.focus')).toBeAttached();
  expect(Number(await film(page).getAttribute('aria-valuenow'))).toBeGreaterThan(85);
});

test.describe('the content policy', () => {
  test.use({ expected: /Content Security Policy/ });

  test('the browser is told by header that neither the page nor its workers may send anything', async ({ page }) => {
    const answer = await page.goto('/');
    const deployed = JSON.parse(readFileSync(join(import.meta.dirname, '../../vercel.json'), 'utf8'));
    const { value: policy } = deployed.headers
      .find((rule: { source: string }) => rule.source === '/(.*)')
      .headers.find((header: { key: string }) => header.key === 'Content-Security-Policy');
    expect(policy).toContain("connect-src 'none'");
    expect(answer?.headers()['content-security-policy']).toBe(policy);

    const send = () =>
      fetch('/', { method: 'POST', body: 'a CV' }).then(
        () => 'sent',
        () => 'blocked',
      );
    expect(await page.evaluate(send)).toBe('blocked');
    await expect
      .poll(() => page.workers().filter((worker) => /pdf|film/.test(worker.url())).length, { timeout: 15_000 })
      .toBe(2);
    for (const worker of page.workers()) expect(await worker.evaluate(send), worker.url()).toBe('blocked');
  });
});

test('files that cannot be read are refused in words, and the page on the light box stays', async ({ page }) => {
  await page.goto('/');
  await developed(page).waitFor();
  const refused = page.getByRole('alert');
  await putOn(page, 'photo.png', 'image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  await expect(refused).toHaveText(/not read here/);
  await putOn(page, 'old.doc', 'application/msword', Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1]));
  await expect(refused).toHaveText(/old Word format/);
  await putOn(page, 'cut.pdf', 'application/pdf', readFileSync(sample('designed')).subarray(0, 900));
  await expect(refused).toHaveText(/could not be read/);
  await putOn(page, 'not-word.docx', 'application/zip', Buffer.from('PK\u0003\u0004 and then nothing'));
  await expect(refused).toHaveText(/could not be read/);
  await expect(page.locator('.lead')).toContainText('mara-ellison.pdf');
});

test('a scan has nothing to read, and the page says so', async ({ page, browser }) => {
  const printer = await browser.newPage();
  await printer.setContent(
    '<svg width="500" height="600"><rect width="500" height="600" fill="#eee"/><path d="M40 60h300M40 90h260" stroke="#111" stroke-width="8"/></svg>',
  );
  const scan = await printer.pdf({ format: 'Letter' });
  await printer.close();
  await page.goto('/');
  await putOn(page, 'scan.pdf', 'application/pdf', scan);
  await expect(page.getByRole('button', { name: /0 words in this file/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Plain version' }).click();
  await expect(page.getByText('There is no text to rebuild.')).toBeVisible();
});

/** Share of the page picture that is ink. An empty page has none. */
const inkOn = (page: Page) =>
  page.locator('.paper img').evaluate((node) => {
    const image = node as HTMLImageElement;
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 260;
    const pen = canvas.getContext('2d')!;
    pen.drawImage(image, 0, 0, 200, 260);
    const { data } = pen.getImageData(0, 0, 200, 260);
    return data.filter((value, index) => index % 4 === 0 && value < 128).length / (200 * 260);
  });

for (const kind of ['ccitt', 'jpx']) {
  test(`a scan stored as ${kind} is shown, and opening it asks the network for nothing`, async ({ page, context }) => {
    await page.goto('/');
    await developed(page).waitFor();
    await readersAreHere(page);
    const requests: string[] = [];
    page.on('request', (request) => !request.url().startsWith('blob:') && requests.push(request.url()));
    await context.setOffline(true);
    await putOn(page, `${kind}.pdf`, 'application/pdf', readFileSync(join(import.meta.dirname, `scans/${kind}.pdf`)));
    await expect(page.locator('.lead')).toContainText(`${kind}.pdf`);
    await expect(page.locator('.paper img')).toHaveAttribute('alt', new RegExp(kind));
    expect(await inkOn(page)).toBeGreaterThan(0.02);
    expect(requests).toEqual([]);
  });
}

test('PDF files opened one after the other, and one over the other, are all shown', async ({ page }) => {
  await page.goto('/');
  await developed(page).waitFor();
  for (const name of ['first.pdf', 'second.pdf', 'third.pdf']) {
    await putOn(page, name, 'application/pdf', readFileSync(sample('designed')));
    await expect(page.locator('.lead')).toContainText(name);
    await expect(page.locator('.paper img')).toHaveAttribute('alt', new RegExp(name));
    await developed(page).waitFor();
    expect(await inkOn(page)).toBeGreaterThan(0.02);
  }
  // Two in a row without waiting: the last one wins, and nothing is called damaged.
  await putOn(page, 'early.pdf', 'application/pdf', readFileSync(sample('plain')));
  await putOn(page, 'late.pdf', 'application/pdf', readFileSync(sample('designed')));
  await expect(page.locator('.lead')).toContainText('late.pdf');
  await expect(page.locator('.paper img')).toHaveAttribute('alt', /late/);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.count').first()).toHaveText('26');
});

test('a plain version longer than the CV has its own pages, and leaving it loses nothing', async ({
  page,
  browser,
}) => {
  const printer = await browser.newPage();
  const job = (n: number) =>
    `<h3>Company ${n}, 20${10 + n} - 20${11 + n}</h3><p>Led a programme of work across several teams, wrote down what was learned and passed it on to the people who came after.</p><p>Moved the weekly reporting to one place.</p>`;
  await printer.setContent(
    `<style>body{font:7px Helvetica;margin:0}h1{font-size:16px}h2,h3,p{margin:3px 0}</style><h1>Sam Rivera</h1><p>sam@example.com</p><h2>Experience</h2>${Array.from({ length: 16 }, (_, index) => job(index + 1)).join('')}`,
  );
  const file = await printer.pdf({ format: 'Letter', margin: { left: '1in', top: '0.6in' }, pageRanges: '1' });
  await printer.close();

  await page.goto('/');
  await putOn(page, 'dense.pdf', 'application/pdf', file);
  await expect(page.locator('.lead')).toContainText('dense.pdf');
  await expect(page.locator('.pager')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Plain version' }).click();
  await page.getByLabel('Phone').fill('+1 (503) 555-0177');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await expect(page.locator('.lead')).toContainText('2/2');

  await page.getByRole('tab', { name: 'Fractures' }).click();
  await expect(page.locator('.lead')).toContainText('dense.pdf');
  await page.getByRole('tab', { name: 'Plain version' }).click();
  await expect(page.getByLabel('Phone')).toHaveValue('+1 (503) 555-0177');
});

test('changing the language keeps corrections, and does not throw away a file that is still loading', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Plain version' }).click();
  await page.getByLabel('Phone').fill('+1 (503) 555-0132');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.waitForTimeout(600);
  await expect(page.getByLabel('الهاتف')).toHaveValue('+1 (503) 555-0132');

  await page.goto('/');
  await developed(page).waitFor();
  await page.evaluate(() => {
    const read = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = async function (this: Blob) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      return read.call(this);
    };
  });
  await putOn(page, 'slow.txt', 'text/plain', Buffer.from('Sam Rivera\nExperience\nHarbour Books 2015 - 2019'));
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('.lead')).toContainText('slow.txt');
});

test('a correction survives a browser that cannot set the page again, or cannot load a font', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Plain version' }).click();
  await expect(page.locator('.lead')).toContainText('plain.docx');
  await page.evaluate(() => {
    document.fonts.load = () => Promise.reject(new Error('no font'));
  });
  await putOn(page, 'my-cv.txt', 'text/plain', Buffer.from('Sam Rivera\nExperience\nHarbour Books 2015 - 2019'));
  await expect(page.locator('.lead')).toContainText('my-cv.txt');

  await page.getByRole('tab', { name: 'Plain version' }).click();
  await expect(page.locator('.lead')).toContainText('plain.docx');
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.getByLabel('Phone').fill('+1 (503) 555-0177');
  await page.waitForTimeout(900);
  await expect(page.getByLabel('Phone')).toHaveValue('+1 (503) 555-0177');
});

test('the telephone number of an Arabic CV is shown as it is dialled, in its field, on the page and on paper', async ({
  page,
}) => {
  await page.goto('/?lang=ar');
  await developed(page).waitFor();
  const file = readFileSync(join(import.meta.dirname, '../files/arabic-from-chrome.pdf'));
  await putOn(page, 'noura.pdf', 'application/pdf', file);
  await expect(page.locator('.lead')).toContainText('noura.pdf');
  await page.getByRole('tab', { name: 'النسخة البسيطة' }).click();
  const field = page.getByLabel('الهاتف');
  await expect(field).toHaveValue('+966 50 123 4567');
  expect(await field.evaluate((node) => getComputedStyle(node).direction)).toBe('ltr');
  await page.emulateMedia({ media: 'print' });
  const line = page.locator('.print p').filter({ hasText: /^\+966 50 123 4567$/ });
  await expect(line).toHaveCSS('direction', 'ltr');
  await expect(line).toHaveCSS('text-align', 'right');
});

test('a number whose order is a guess is marked until its owner confirms or corrects it', async ({ page }) => {
  await page.goto('/?lang=ar');
  await developed(page).waitFor();
  const [doubt, note] = [
    page.getByText('هذه الصفحة مخزّنة بالمقلوب.'),
    page.locator('.plain').getByText('تأكد من رقم الهاتف'),
  ];

  await page.getByRole('tab', { name: 'النسخة البسيطة' }).click();
  await expect(doubt.first()).toBeVisible();
  await expect(note).toBeVisible();
  // Printing cannot be stopped from any tab, so the paper says it as well.
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print')).toContainText('تأكد من رقم الهاتف');
  await page.emulateMedia({ media: 'screen' });
  await page.getByLabel('المسمى').fill('مهندسة بيانات');
  await expect(doubt).toBeVisible();
  await page.getByRole('button', { name: 'الرقم صحيح' }).click();
  await expect(doubt).toHaveCount(0);
  await expect(note).toHaveCount(0);
  await expect(page.locator('.print')).not.toContainText('تأكد من رقم الهاتف');
  await expect(page.getByLabel('الهاتف')).toHaveValue('٠١١ ٠٠٠ ٠١٣٢');

  await page.getByRole('button', { name: 'تراجع عن تعديلاتي' }).click();
  await expect(doubt).toBeVisible();
  await page.getByLabel('الهاتف').fill('٠١١ ٠٠٠ ٠١٣٣');
  await expect(doubt).toHaveCount(0);
});

test('a field that its owner clears says nothing about other sections', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Plain', exact: true }).click();
  await expect(page.getByText('Nothing is broken.', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Plain version' }).click();
  await expect(page.getByLabel('Phone')).toHaveValue('+1 (503) 555-0132');
  await page.getByLabel('Phone').fill('');
  await expect(page.getByText('in another section')).toHaveCount(0);
  await expect(page.getByText('Not in the text of the file.')).toHaveCount(0);
});

for (const width of [1440, 390]) {
  test(`a file that is cut says so, ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await developed(page).waitFor();
    await putOn(page, 'endless.txt', 'text/plain', Buffer.from('Sam Rivera wrote this line again. '.repeat(40_000)));
    await expect(page.locator('.lead')).toContainText('endless.txt');
    if (width < 1000) await page.locator('.grip').click();
    const note = page.getByText('This file is longer. The first 8 pages are on the light box.');
    await note.scrollIntoViewIfNeeded();
    await expect(note).toBeInViewport();
  });
}

test('a page that cannot be drawn is said to be so, and its words are still read', async ({ page }) => {
  await page.goto('/');
  await developed(page).waitFor();
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (done) => done(null);
  });
  await putOn(page, 'my-cv.txt', 'text/plain', Buffer.from('Sam Rivera\nExperience\nHarbour Books 2015 - 2019'));
  await expect(page.getByText('The picture of this page could not be drawn.')).toBeVisible();
  // Nothing hides the message: there is no picture to lay the film on.
  await expect(film(page)).toHaveAttribute('aria-valuetext', 'The film is off the page.');
  await expect(page.getByText('Nothing is broken.', { exact: true })).toBeVisible();
});

test.describe('when a part of the page fails', () => {
  test.use({ expected: /undefined/ });

  test('the rest stands, the text of the visitor is kept, and another CV can be put on', async ({ page }) => {
    // A sample without a page is a state that cannot happen, which is what this is for.
    await page.route(/assets\/plain-[^/]+\.js$/, async (route) => {
      const answer = await route.fetch();
      const code = await answer.text();
      await route.fulfill({ response: answer, body: code.replace('[{width:612,height:792}]', '[]') });
    });
    await page.goto('/');
    await page.getByRole('tab', { name: 'Job post' }).click();
    await page.getByLabel('Paste the text of a posting').fill('We need Figma and SQL.');
    await page.getByRole('button', { name: 'Plain', exact: true }).click();
    await expect(page.getByText('The light box could not show this page.')).toBeVisible();
    await expect(page.getByLabel('Paste the text of a posting')).toHaveValue('We need Figma and SQL.');
    await page.getByRole('button', { name: 'Designed', exact: true }).click();
    await expect(developed(page)).toBeAttached();
  });
});

test('a job post is held against the film, and is still there after a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Job post' }).click();
  await page.getByRole('button', { name: 'Use a sample posting' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'terms come through' })).toBeVisible();
  await page.locator('.broken').getByRole('button', { name: 'interaction design' }).click();
  await expect(page.locator('.focus')).toBeAttached();
  await expect(page.locator('.quotes mark').filter({ hasText: 'accessibility' })).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Job post' }).click();
  await expect(page.getByLabel('Paste the text of a posting')).toHaveValue(/Senior product designer, Checkout/);
});

test('the plain version is corrected, shown on the light box and taken as a real Word file', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Plain version' }).click();
  await expect(page.getByText('Not in the text of the file. Type it here.')).toBeVisible();
  await page.getByLabel('Phone').fill('+1 (503) 555-0132');
  await expect(page.locator('.lead')).toContainText('plain.docx');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download Word file' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('Mara Ellison.docx');
  const bytes = new Uint8Array(readFileSync(await download.path()));
  const text = readDocx(bytes).blocks.map((block) =>
    block.kind === 'text' ? block.runs.map((run) => run.text).join('') : '',
  );
  expect(text).toContain('+1 (503) 555-0132, mara@example.com, maraellison.example');
  expect(text).toContain(
    'Led user research and interaction design for loans. Approval went from nine days to one afternoon.',
  );

  await putOn(page, 'back-again.docx', 'application/octet-stream', Buffer.from(bytes));
  await expect(page.getByText('Nothing is broken.', { exact: true })).toBeVisible();

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.app')).toBeHidden();
  await expect(page.locator('.print h1')).toHaveText('Mara Ellison');
});

test.describe('Arabic on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });

  test('opens mirrored on the Arabic CV, moves the film with the arrows, and comes closer to a finding', async ({
    page,
  }) => {
    await page.goto('/?lang=ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await developed(page).waitFor();
    await expect(page.getByRole('button', { name: /88 كلمة مخزّنة بالمقلوب/ })).toBeVisible();
    await film(page).focus();
    await page.keyboard.press('Home');
    await expect(film(page)).toHaveAttribute('aria-valuetext', 'الفيلم خارج الصفحة.');
    await page.keyboard.press('ArrowUp');
    await expect(film(page)).toHaveAttribute('aria-valuenow', '5');

    await page.getByRole('button', { name: 'الكسور', exact: true }).click();
    await page.getByRole('button', { name: /3 أشكال حروف بلا رمز/ }).click();
    await expect(page.locator('.desk')).not.toHaveAttribute('data-open');
    await page.getByRole('button', { name: 'الصفحة كاملة' }).click();
    await expect(page.getByRole('button', { name: 'الصفحة كاملة' })).toBeHidden();

    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('.lead')).toContainText('mara-ellison.pdf');
    expect(new URL(page.url()).search).toBe('');
  });
});

test('no width scrolls sideways, in either language', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const query of ['', '?lang=ar']) {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/${query}`);
      await developed(page).waitFor();
      const overflow = await page.evaluate(() => {
        scrollTo(500, 0);
        return [document.documentElement.scrollWidth - innerWidth, scrollX];
      });
      expect(overflow[1], `${width} ${query}`).toBe(0);
      expect(overflow[0], `${width} ${query}`).toBeLessThanOrEqual(0);
    }
  }
});
