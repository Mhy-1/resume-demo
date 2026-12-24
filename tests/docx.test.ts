import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DOMParser } from '@xmldom/xmldom';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import { readDocx } from '../src/core/docx-read';
import { outline, writeDocx } from '../src/core/docx-write';
import { examine } from '../src/core/examine';
import type { PlainCv } from '../src/core/plain';
import { typeset } from '../src/core/typeset';
import { parseXml, textOf } from '../src/core/xml';

const letter = { width: 612, height: 792 };
const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

const cv: PlainCv = {
  rtl: false,
  name: 'Mara <Ellison> & Co',
  headline: 'Product designer "payments"',
  phone: '+1 (503) 555-0132',
  email: 'mara@example.com',
  links: 'maraellison.example',
  sections: [
    {
      title: 'Experience',
      lines: [
        'Halden Bank, 2017 – 2021',
        '• Led user research',
        '• Ran tests with 140 people',
        'A null \u0000 and a bell \u0007 are not text',
      ],
    },
    { title: 'Languages', lines: ['English and العربية'] },
  ],
};
const arabic: PlainCv = {
  rtl: true,
  name: 'نورة السالم',
  headline: 'مهندسة بيانات',
  phone: '٠١١ ٠٠٠ ٠١٣٢',
  email: 'noura@example.com',
  links: 'الرياض',
  sections: [
    { title: 'الخبرة العملية', lines: ['مدفوعات سنا، ٢٠٢١ – الآن', 'خبرة في SQL وAdobe Photoshop منذ سنوات'] },
  ],
};

const open = (bytes: Uint8Array) => {
  const { blocks, sheet } = readDocx(bytes);
  return typeset(blocks, sheet, (text, size) => text.length * size * 0.5, 'docx');
};
const parse = (xml: string) =>
  new DOMParser({ onError: (level, message) => assert.fail(`${level}: ${message}`) }).parseFromString(xml, 'text/xml');

test('the Word file is a valid package: every part is well formed, declared and connected', () => {
  for (const each of [cv, arabic]) {
    const parts = Object.fromEntries(
      Object.entries(unzipSync(writeDocx(each, letter))).map(([name, bytes]) => [name, strFromU8(bytes)]),
    );
    for (const xml of Object.values(parts)) parse(xml);

    const declared = [...parts['[Content_Types].xml'].matchAll(/PartName="\/([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(
      declared.filter((name) => !(name in parts)),
      [],
    );
    const targets = (rels: string, folder: string) =>
      [...parts[rels].matchAll(/Target="([^"]+)"/g)].map((match) => folder + match[1]);
    for (const target of [...targets('_rels/.rels', ''), ...targets('word/_rels/document.xml.rels', 'word/')])
      assert.ok(target in parts, target);

    const used = [...parts['word/document.xml'].matchAll(/w:pStyle w:val="([^"]+)"/g)].map((match) => match[1]);
    for (const style of used) assert.ok(parts['word/styles.xml'].includes(`w:styleId="${style}"`), style);
  }
});

test('the content read back through the reader of this site is the content that was written', () => {
  for (const each of [cv, arabic]) {
    const written = outline(each).map((line) =>
      line.text
        .replace(/\p{Cc}/gu, '')
        .split(/\s+/)
        .join(' '),
    );
    const { blocks } = readDocx(writeDocx(each, letter));
    const read = blocks.map((block) =>
      block.kind === 'text'
        ? block.runs
            .map((part) => part.text)
            .join('')
            .split(/\s+/)
            .join(' ')
        : '',
    );
    assert.deepEqual(read, written);
  }
});

test('the plain version has no fracture, in English and in Arabic', () => {
  for (const each of [cv, arabic]) {
    const report = examine(open(writeDocx(each, letter)).source);
    assert.deepEqual(report.findings, []);
    assert.equal(report.rtl, each.rtl);
    assert.deepEqual(
      new Set(report.recognised.map((fact) => fact.kind)),
      new Set(each.rtl ? ['email', 'phone', 'section', 'date'] : ['email', 'phone', 'link', 'section', 'date']),
    );
  }
});

test('an Arabic file says so in the section and in every paragraph, but for the telephone number', () => {
  const xml = strFromU8(unzipSync(writeDocx(arabic, letter))['word/document.xml']);
  const paragraphs = xml.match(/<w:p>.*?<\/w:p>/g)!;
  const leftToRight = paragraphs.filter((entry) => !/<w:pPr><w:pStyle [^>]+\/><w:bidi\/><\/w:pPr>/.test(entry));
  assert.equal(paragraphs.length, outline(arabic).length);
  assert.equal(leftToRight.length, 1);
  assert.ok(leftToRight[0].includes('٠١١'));
  assert.match(xml, /<w:sectPr>.*<w:bidi\/><\/w:sectPr>/);
  assert.match(xml, /<w:r><w:t [^>]+>SQL /);
});

const wordFile = (body: string, extra: Record<string, string> = {}) =>
  zipSync(
    Object.fromEntries(
      Object.entries({ 'word/document.xml': `<w:document ${w}><w:body>${body}</w:body></w:document>`, ...extra }).map(
        ([name, xml]) => [name, strToU8(xml)],
      ),
    ),
  );
const p = (text: string) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
const wordsOf = (bytes: Uint8Array) => examine(open(bytes).source);

test('words in a header are on the page and never reach a parser that reads the body', () => {
  const report = wordsOf(
    wordFile(`${p('Experience')}<w:sectPr><w:headerReference w:type="default" r:id="rId7"/></w:sectPr>`, {
      'word/_rels/document.xml.rels': '<Relationships><Relationship Id="rId7" Target="header1.xml"/></Relationships>',
      'word/header1.xml': `<w:hdr ${w}>${p('Mara Ellison mara@example.com')}</w:hdr>`,
    }),
  );
  assert.deepEqual(
    report.received.map((word) => word.stored),
    ['Experience'],
  );
  assert.deepEqual(
    report.findings.map(({ kind, count }) => [kind, count]),
    [['outside', 3]],
  );
  assert.equal(
    report.recognised.some((fact) => fact.kind === 'email'),
    false,
  );
  assert.equal(
    report.present.some((fact) => fact.kind === 'email'),
    true,
  );
});

test('a phone number in a header is out of reach, and is not called missing because of a picture', () => {
  const picture = '<w:p><w:r><w:drawing><wp:extent cx="1270000" cy="1270000"/><a:blip/></w:drawing></w:r></w:p>';
  const report = wordsOf(
    wordFile(`${picture}<w:sectPr><w:headerReference w:type="default" r:id="rId7"/></w:sectPr>`, {
      'word/_rels/document.xml.rels': '<Relationships><Relationship Id="rId7" Target="header1.xml"/></Relationships>',
      'word/header1.xml': `<w:hdr ${w}>${p('+1 (503) 555-0132')}${p('mara@example.com')}</w:hdr>`,
    }),
  );
  assert.deepEqual(
    report.findings.map((finding) => finding.kind),
    ['outside', 'picture'],
  );
});

test('a text box that is stored twice, for new and for old readers, is read once', () => {
  const box = (text: string) => `<w:txbxContent>${p(text)}</w:txbxContent>`;
  const report = wordsOf(
    wordFile(
      `<w:p><w:r><mc:AlternateContent><mc:Choice><w:drawing><wps:txbx>${box('Call me')}</wps:txbx></w:drawing></mc:Choice><mc:Fallback><w:pict><v:textbox>${box('Call me')}</v:textbox></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>${p('Skills')}`,
    ),
  );
  assert.deepEqual(report.words.map((word) => word.stored).sort(), ['Call', 'Skills', 'me']);
  assert.equal(report.findings[0].kind, 'outside');
});

test('deleted text and field codes are not words of the document', () => {
  const report = wordsOf(
    wordFile(
      '<w:p><w:del><w:r><w:delText>Old name</w:delText></w:r></w:del><w:r><w:instrText>HYPERLINK "x"</w:instrText></w:r><w:ins><w:r><w:t>New name</w:t></w:r></w:ins></w:p>',
    ),
  );
  assert.deepEqual(
    report.words.map((word) => word.stored),
    ['New', 'name'],
  );
});

test('text in a table comes out cell by cell and is reported', () => {
  const cell = (text: string) => `<w:tc>${p(text)}</w:tc>`;
  const report = wordsOf(
    wordFile(
      `<w:tbl><w:tr>${cell('Figma')}${cell('Daily')}</w:tr><w:tr>${cell('SQL')}${cell('Weekly')}</w:tr></w:tbl>`,
    ),
  );
  assert.deepEqual(
    report.received.map((word) => word.stored),
    ['Figma', 'Daily', 'SQL', 'Weekly'],
  );
  assert.equal(report.findings.find((finding) => finding.kind === 'table')?.count, 4);
});

test('the XML reader agrees with an independent one, and refuses what is not well formed', () => {
  const xml = '<a x="1 &amp; 2"><!-- no --><b>one &#x41;&lt;</b><![CDATA[<two>]]><c/> three</a>';
  assert.equal(textOf(parseXml(xml)), parse(xml).documentElement!.textContent);
  assert.equal(parseXml(xml).attributes.x, '1 & 2');
  for (const bad of ['', '<a>', '<a></b>', '<a><b></a></b>', 'text', '<a x=1></a>'])
    assert.throws(() => parseXml(bad), SyntaxError, bad);
});

test('an entity that a file defines for itself is never expanded', () => {
  const bomb = '<!DOCTYPE x><a>&lol;</a>';
  assert.equal(textOf(parseXml(bomb)), '&lol;');
});

const cellOf = (text: string) => `<w:tc>${p(text)}</w:tc>`;
const sdt = (inner: string) => `<w:sdt><w:sdtPr/><w:sdtContent>${inner}</w:sdtContent></w:sdt>`;
const stored = (body: string) => wordsOf(wordFile(body)).words.map((word) => word.stored);

test('rows and cells inside content controls are read', () => {
  assert.deepEqual(
    stored(
      `<w:tbl><w:tr>${cellOf('Figma')}</w:tr>${sdt(`<w:tr>${cellOf('SQL')}${sdt(cellOf('Daily'))}</w:tr>`)}</w:tbl>`,
    ),
    ['Figma', 'SQL', 'Daily'],
  );
});

test('every text box of a grouped drawing is read, each of them once', () => {
  const box = (text: string) => `<wps:wsp><wps:txbx><w:txbxContent>${p(text)}</w:txbxContent></wps:txbx></wps:wsp>`;
  const group = (tag: string) => `<${tag}><wpg:wgp>${box('Phone')}${box('Email')}${box('City')}</wpg:wgp></${tag}>`;
  const drawing = `<w:p><w:r><mc:AlternateContent><mc:Choice>${group('w:drawing')}</mc:Choice><mc:Fallback>${group('w:pict')}</mc:Fallback></mc:AlternateContent></w:r></w:p>`;
  assert.deepEqual(stored(drawing), ['Phone', 'Email', 'City']);
});

test('text whose direction is set by hand is read', () => {
  const inner = (text: string) => `<w:r><w:t>${text}</w:t></w:r>`;
  assert.deepEqual(
    stored(
      `<w:p>${inner('one ')}<w:dir w:val="rtl">${inner('two ')}</w:dir><w:bdo w:val="ltr">${inner('three')}</w:bdo></w:p>`,
    ),
    ['one', 'two', 'three'],
  );
});

test('a table in a header is still in the header, and a text box in a table is still a text box', () => {
  const table = `<w:tbl><w:tr>${cellOf('mara@example.com')}${cellOf('+1 (503) 555-0132')}</w:tr></w:tbl>`;
  const report = wordsOf(
    wordFile(`${p('Experience')}<w:sectPr><w:headerReference w:type="default" r:id="rId7"/></w:sectPr>`, {
      'word/_rels/document.xml.rels': '<Relationships><Relationship Id="rId7" Target="header1.xml"/></Relationships>',
      'word/header1.xml': `<w:hdr ${w}>${table}</w:hdr>`,
    }),
  );
  assert.deepEqual(
    report.received.map((word) => word.stored),
    ['Experience'],
  );
  assert.deepEqual(
    report.findings.map((finding) => finding.kind),
    ['outside'],
  );

  const boxed = `<w:tc><w:p><w:r><w:drawing><w:txbxContent>${p('Portland')}</w:txbxContent></w:drawing></w:r></w:p></w:tc>`;
  const inTable = wordsOf(wordFile(`<w:tbl><w:tr>${cellOf('City')}${boxed}</w:tr></w:tbl>`));
  assert.deepEqual(
    inTable.received.map((word) => word.stored),
    ['City'],
  );
});

test('a small file that unpacks into a large one is refused before it is unpacked', () => {
  const many = Object.fromEntries(
    Array.from({ length: 60 }, (_, index) => [`word/header${index}.xml`, `<w:hdr>${' '.repeat(2e6)}</w:hdr>`]),
  );
  const bytes = wordFile(p('Experience'), many);
  assert.ok(bytes.length < 1e6);
  const started = performance.now();
  assert.throws(() => readDocx(bytes));
  assert.ok(performance.now() - started < 1500);
});

test('a page of an impossible size is brought back to a real one', () => {
  const { sheet } = readDocx(wordFile(`${p('Hello')}<w:sectPr><w:pgSz w:w="2" w:h="99999999999"/></w:sectPr>`));
  assert.ok(sheet.width >= 200 && sheet.height <= 2000 && sheet.margin < sheet.width / 3);
});

test('headers and footers of every section are read, each of them once', () => {
  const reference = (kind: string, id: string) => `<w:${kind}Reference w:type="default" r:id="${id}"/>`;
  const broken = `<w:p><w:pPr><w:sectPr>${reference('header', 'rId7')}${reference('footer', 'rId8')}</w:sectPr></w:pPr></w:p>`;
  const report = wordsOf(
    wordFile(`${broken}${p('Experience')}<w:sectPr>${reference('header', 'rId7')}</w:sectPr>`, {
      'word/_rels/document.xml.rels':
        '<Relationships><Relationship Id="rId7" Target="header1.xml"/><Relationship Id="rId8" Target="footer1.xml"/></Relationships>',
      'word/header1.xml': `<w:hdr ${w}>${p('Mara Ellison mara@example.com')}</w:hdr>`,
      'word/footer1.xml': `<w:ftr ${w}>${p('Portland')}</w:ftr>`,
    }),
  );
  assert.deepEqual(
    report.words.map((word) => word.stored),
    ['Mara', 'Ellison', 'mara@example.com', 'Experience', 'Portland'],
  );
  assert.deepEqual(
    report.findings.map(({ kind, count }) => [kind, count]),
    [['outside', 4]],
  );
});

test('a header is found by a target from the root of the package too', () => {
  for (const target of ['header1.xml', '/word/header1.xml', './header1.xml']) {
    const report = wordsOf(
      wordFile(`${p('Experience')}<w:sectPr><w:headerReference w:type="default" r:id="rId7"/></w:sectPr>`, {
        'word/_rels/document.xml.rels': `<Relationships><Relationship Id="rId7" Target="${target}"/></Relationships>`,
        'word/header1.xml': `<w:hdr ${w}>${p('Mara')}</w:hdr>`,
      }),
    );
    assert.deepEqual(
      report.words.map((word) => word.stored),
      ['Mara', 'Experience'],
      target,
    );
  }
});

test('a Western telephone number in an Arabic CV has a line of its own that runs left to right', () => {
  const file = writeDocx({ ...arabic, phone: '+966 50 123 4567' }, letter);
  const xml = strFromU8(unzipSync(file)['word/document.xml']);
  const [paragraph] = xml.match(/<w:p>(?:(?!<\/w:p>).)*\+966.*?<\/w:p>/)!;
  assert.match(paragraph, /<w:pPr><w:pStyle [^>]+\/><w:bidi w:val="0"\/><w:jc w:val="right"\/><\/w:pPr>/);
  assert.match(paragraph, />\+966 50 123 4567</);

  const { source } = open(file);
  const at = Object.fromEntries(source.items.map((item) => [item.text, item.x]));
  assert.ok(at['+966'] < at['50'] && at['50'] < at['123'] && at['123'] < at['4567']);
  const report = examine(source);
  assert.deepEqual(report.findings, []);
  assert.equal(report.recognised.find((fact) => fact.kind === 'phone')?.value, '+966 50 123 4567');
});

test('a number without spaces and a number in Arabic digits have a line of their own too', () => {
  for (const [phone, text] of [
    ['+966501234567', '+966501234567'],
    ['٠١١ ٠٠٠ ٠١٣٢', '٠١١\u00a0٠٠٠\u00a0٠١٣٢'],
    ['+٩٦٦ ٥٠ ١٢٣ ٤٥٦٧', '+٩٦٦\u00a0٥٠\u00a0١٢٣\u00a0٤٥٦٧'],
  ]) {
    const line = outline({ ...arabic, phone }).find((entry) => entry.ltr);
    assert.equal(line?.text, text);
    const report = examine(open(writeDocx({ ...arabic, phone }, letter)).source);
    assert.deepEqual(report.findings, []);
    assert.ok(report.recognised.some((fact) => fact.kind === 'phone'));
  }
  assert.ok(!outline(cv).some((entry) => entry.ltr));
});

test('an English line in an Arabic CV runs left to right in the file and on the page', () => {
  const english = ['Halden Bank 2017 – 2021', '10+ years of experience', 'Python 3, SQL'];
  const mixed = 'خبرة في Halden Bank 2017 – 2021';
  const each = { ...arabic, sections: [{ title: 'الخبرة العملية', lines: [...english, mixed, '• Figma'] }] };
  const lines = outline(each);
  assert.deepEqual(
    lines.filter((line) => line.ltr).map((line) => line.text.replace(/\u00a0/g, ' ')),
    ['٠١١ ٠٠٠ ٠١٣٢', ...english],
  );

  const { source } = open(writeDocx(each, letter));
  const shown = new Map<number, string[]>();
  for (const item of [...source.items].sort((a, b) => a.x - b.x))
    shown.set(item.y, [...(shown.get(item.y) ?? []), item.text]);
  const rows = [...shown.values()].map((row) => row.join(' '));
  for (const line of [...english, 'Halden Bank 2017 – 2021 في خبرة'])
    assert.ok(rows.includes(line), `${line} / ${rows.join(' | ')}`);
  assert.deepEqual(examine(source).findings, []);
});
