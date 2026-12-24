# CV X-ray

What is left of your CV after a machine has read it? Many hiring systems do not see the page. They get a stream of words, in the order the file stores them. I built CV X-ray to lay the two on top of each other: a CV on a light box, and a film that slides over it and shows only what a parser gets.

[Open CV X-ray](https://resume.lab.mdajam.com/) · [Read the engine](src/core/examine.ts) · [Inspect the tests](tests)

![A film slides over a two-column CV on a light box. Under it the letters turn to bone, and an orange thread jumps between the columns 26 times. The plain CV of the same person has no orange in it at all.](demo.webp)

## Try the interesting path

1. The CV on the light box looks good and reads badly. Slide the film across it, with the pointer or the arrow keys, and follow the orange thread: *Cut checkout drop-off from 38% to **Pottery, sea swimming** 21% in two quarters.*
2. Select **0 phone numbers in the text**. The number is on the page, inside a picture. On the film that place is empty.
3. Switch to **Plain**: the same person, the same words, no fracture. Then to **Arabic**, where a browser has stored 88 words back to front.
4. Open **Job post** and use the sample posting. "Interaction design" is on the page, but the file puts "Prototyping" between the two words, so a search does not find it.
5. Open your own CV. Under **Plain version**, correct what is missing and take a Word file with the words in the right order.

## Your file stays with you

PDF, DOCX and TXT files are read in the browser. There is no server to send them to, and the [content policy](vercel.json) makes the browser enforce it: `connect-src 'none'` blocks fetch, XMLHttpRequest, WebSocket and beacons, and nothing loads from another host. It is sent as a header, because the workers that read your file obey only the policy they are delivered with. The PDF and Word readers are fetched from this site shortly after the page opens. [The tests](tests/e2e/xray.spec.ts) run with that header, try to send from the page and from each worker, then take the browser offline and open a CV. Nothing about the CV is stored, so a reload forgets it and any corrections to it. The text of a job post is kept in local storage until you clear it.

## Engineering decisions

| Design question | Implementation |
| --- | --- |
| What does "broken" mean, exactly? | [Two orders](src/core/order.ts) are computed for the same words, as stored and as a person reads them. A fracture is a place where they disagree. Where a page can sensibly be read in two ways, the file gets the benefit of the doubt. |
| Can the picture claim more than the engine knows? | [The film](src/core/expose.ts) is developed from the ink of the real page, and only inside words a parser receives. A number in a picture cannot appear on it. |
| How does it stay smooth? | The film is computed once in a worker. [Sliding](src/app/useSlide.ts) moves the sheet and moves its image back by the same amount, so nothing is redrawn and nothing runs at rest. |
| How does it read Arabic that is stored backwards? | [Words](src/core/words.ts) are put together from letter shapes by their place on the page. [Matching](src/core/text.ts) ignores vowel marks, tatweel and the forms of alef, ya and ta marbuta. |
| When does a job post match? | [Whole words only](src/core/posting.ts), and every answer names its evidence. A term that is on the page but split in the file is reported as broken, not as missing. |
| Is the Word file real? | [The writer](src/core/docx-write.ts) makes a package with heading and list styles, right to left where needed. The plain page on the light box is that file, read back by [the same reader](src/core/docx-read.ts) that opens yours. |
| Are the samples honest? | They are [PDF files](public/samples) printed from [this source](samples/pages.ts). A test reads them again and compares the result with what the site shows. |

The engine in [`src/core`](src/core) is plain TypeScript without React or browser APIs. It takes one input: text items with position, size, font and stored order.

## Limits

- The film shows what one plain text reader gets: PDF.js for PDF, and the body of the document for Word. Real hiring systems differ. Some sort words by position, and some run text recognition. This is not a prediction of what any product will do, and there is no score.
- It cannot know what a picture says. It reports that a picture is there and that a phone number or e-mail address is nowhere in the text.
- Text that was turned into outlines is absent from the film, but it is not reported as a finding.
- Footnotes and comments of a Word file are not read.
- Word and text files store no positions, so this site sets their page itself. It will not match Word line for line.
- A term is taken from a posting if it is in [a list of known skills](src/core/skills.ts) or is written like a name, such as OpenAPI. Other wording is not picked up.
- On a page stored back to front, the order of the groups in a phone number can be a guess. The plain version then marks the number until its owner has compared it with the page.
- Chrome prints Arabic into a PDF back to front, so for Arabic the page recommends the Word file over printing.
- The first eight pages of a file are read, and at most 200,000 characters of a Word or text file. The page says when there was more.

## Run locally

Use Node.js 22.13 or newer and npm.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:53530/>, or <http://127.0.0.1:53530/?lang=ar> for Arabic. Adding `?only=lightbox` leaves the light box alone in the dark.

## Verify

```sh
npm run check
npx playwright install chromium
npm run test:e2e
```

The check command runs ESLint, TypeScript, the unit tests and a production build. The Playwright suite builds the app and tests it on a local port. [GitHub Actions](.github/workflows/ci.yml) runs the same on pull requests and on `main`. `npm run samples` prints the sample CVs again.

Built with React, TypeScript, Vite, PDF.js and fflate. The typefaces are Schibsted Grotesk, Estedad and Martian Mono. Their licences are in [src/fonts](src/fonts). The sample CVs are set in Young Serif, Newsreader, Instrument Sans, Tajawal and Noto Kufi Arabic with Phosphor icons. Everyone in them is made up.

## License

MIT
