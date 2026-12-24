import { strToU8, zipSync } from 'fflate';

import { endsWithDate } from './facts';
import type { PlainCv } from './plain';
import { hasArabicLetter, hasLatinLetter } from './text';
import { escapeXml } from './xml';

const main = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packages = 'http://schemas.openxmlformats.org/package/2006';
const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

export type PlainRole = 'Title' | 'Subtitle' | 'Heading1' | 'Entry' | 'ListBullet' | 'Normal';

export interface PlainLine {
  readonly role: PlainRole;
  readonly text: string;
  /** Read from the left, although the CV is read from the right. */
  readonly ltr?: true;
}

/** The paragraphs of a plain CV, one column, top to bottom. The page, the Word file and the print all use these. */
export function outline(cv: PlainCv): PlainLine[] {
  const comma = cv.rtl ? '، ' : ', ';
  // In a line that runs to the left, "+966 50 123" is shown as "123 50 966+". A mark that turns it
  // round would be one more character for a parser to trip on, so it gets a line of its own.
  const alone = cv.rtl && /^\+|\p{Nd}\P{Nd}+\p{Nd}/u.test(cv.phone);
  // Arabic digits run to the left in any line, group by group, unless the space holds them together.
  const number = /[\u0660-\u0669]/.test(cv.phone) ? cv.phone.replace(/ /g, '\u00a0') : cv.phone;
  const lines: PlainLine[] = [
    { role: 'Title', text: cv.name },
    { role: 'Subtitle', text: cv.headline },
    ...(alone ? [{ role: 'Normal', text: number, ltr: true } as const] : []),
    { role: 'Normal', text: [alone ? '' : cv.phone, cv.email, cv.links].filter((text) => text.trim()).join(comma) },
    ...cv.sections.flatMap((section) => [
      { role: 'Heading1' as const, text: section.title },
      ...section.lines.map((line) =>
        /^•\s*/.test(line)
          ? { role: 'ListBullet' as const, text: line.replace(/^•\s*/, '') }
          : { role: endsWithDate(line) ? ('Entry' as const) : ('Normal' as const), text: line },
      ),
    ]),
  ];
  // An English line in an Arabic CV has a direction too: "10+ years" would be shown as "years +10".
  const isForeign = ({ role, text }: PlainLine) =>
    cv.rtl && role !== 'ListBullet' && hasLatinLetter(text) && !hasArabicLetter(text);
  return lines
    .map((line) => ({ ...line, text: line.text.trim(), ...(isForeign(line) ? { ltr: true as const } : {}) }))
    .filter((line) => line.text);
}

/** Writes a Word file: real heading and list styles, right to left where the CV is. */
export function writeDocx(cv: PlainCv, page: { readonly width: number; readonly height: number }): Uint8Array {
  const paragraphs = outline(cv)
    .map((line) => paragraph(line, cv.rtl))
    .join('');
  const section = `<w:sectPr><w:pgSz w:w="${Math.round(page.width * 20)}" w:h="${Math.round(page.height * 20)}"/><w:pgMar w:top="1200" w:right="1300" w:bottom="1200" w:left="1300" w:header="700" w:footer="700" w:gutter="0"/>${cv.rtl ? '<w:bidi/>' : ''}</w:sectPr>`;
  const files: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="${packages}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${packages}/relationships"><Relationship Id="rId1" Type="${office}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="${packages}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    'docProps/core.xml': `<cp:coreProperties xmlns:cp="${packages}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(cv.name)}</dc:title><dc:creator>${escapeXml(cv.name)}</dc:creator></cp:coreProperties>`,
    'word/_rels/document.xml.rels': `<Relationships xmlns="${packages}/relationships"><Relationship Id="rId1" Type="${office}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${office}/numbering" Target="numbering.xml"/></Relationships>`,
    'word/document.xml': `<w:document xmlns:w="${main}"><w:body>${paragraphs}${section}</w:body></w:document>`,
    'word/styles.xml': styles(cv.rtl),
    'word/numbering.xml': `<w:numbering xmlns:w="${main}"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="284" w:hanging="284"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8(head + xml)])));
}

function paragraph({ role, text, ltr }: PlainLine, rtl: boolean): string {
  // Word ignores a paragraph whose properties are out of the order the schema gives them.
  const direction = ltr ? '<w:bidi w:val="0"/><w:jc w:val="right"/>' : rtl ? '<w:bidi/>' : '';
  const properties = `<w:pPr><w:pStyle w:val="${role}"/>${direction}</w:pPr>`;
  const runs = splitScripts(text, rtl && !ltr).map(
    ({ part, arabic }) =>
      `<w:r>${arabic ? '<w:rPr><w:rtl/></w:rPr>' : ''}<w:t xml:space="preserve">${escapeXml(part)}</w:t></w:r>`,
  );
  return `<w:p>${properties}${runs.join('')}</w:p>`;
}

/** Word chooses font and size by script, and it needs to be told which runs are Arabic. */
function splitScripts(text: string, rtl: boolean): { part: string; arabic: boolean }[] {
  const parts: { part: string; arabic: boolean }[] = [];
  for (const part of text.match(/\s+|\S+/gu) ?? []) {
    const last = parts.at(-1);
    const neutral = !/\p{L}/u.test(part);
    const arabic = neutral ? (last?.arabic ?? rtl) : hasArabicLetter(part);
    if (last && last.arabic === arabic) last.part += part;
    else parts.push({ part, arabic });
  }
  return parts;
}

function styles(rtl: boolean): string {
  const fonts = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Arial"/>';
  const style = (id: string, name: string, paragraph: string, run: string, extra = '') =>
    `<w:style w:type="paragraph" w:styleId="${id}"${extra}><w:name w:val="${name}"/>${id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>'}<w:qFormat/><w:pPr>${paragraph}</w:pPr><w:rPr>${run}</w:rPr></w:style>`;
  const size = (half: number) => `<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>`;
  const bold = '<w:b/><w:bCs/>';
  return (
    `<w:styles xmlns:w="${main}"><w:docDefaults><w:rPrDefault><w:rPr>${fonts}${size(22)}<w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
    style('Normal', 'Normal', rtl ? '<w:bidi/>' : '', '', ' w:default="1"') +
    style('Title', 'Title', '<w:spacing w:after="40"/>', bold + size(44)) +
    style('Subtitle', 'Subtitle', '<w:spacing w:after="40"/>', size(24)) +
    style(
      'Heading1',
      'heading 1',
      '<w:keepNext/><w:spacing w:before="300" w:after="80"/><w:outlineLvl w:val="0"/>',
      bold + size(28),
    ) +
    style('Entry', 'Entry', '<w:keepNext/><w:spacing w:before="120" w:after="20"/>', bold, ' w:customStyle="1"') +
    style(
      'ListBullet',
      'List Bullet',
      '<w:numPr><w:numId w:val="1"/></w:numPr><w:ind w:left="284" w:hanging="284"/>',
      '',
    ) +
    '</w:styles>'
  );
}
