import { strFromU8, unzipSync } from 'fflate';

import { readsRightToLeft } from './text';
import type { Part } from './types';
import type { Block, Run, Sheet } from './typeset';
import { child, elements, parseXml, textOf } from './xml';
import type { Element } from './xml';

export interface WordFile {
  readonly blocks: readonly Block[];
  readonly sheet: Sheet;
}

interface Style {
  readonly size: number;
  readonly bold: boolean;
  readonly bullet: boolean;
  readonly before: number;
}

/**
 * Reads the text of a Word file in the order its parts store it. Headers, footers and text boxes
 * live outside the body; they are read too, and marked with the part they come from.
 */
export function readDocx(bytes: Uint8Array): WordFile {
  // What a file unpacks to is written in it before it is unpacked. A CV needs a fraction of this.
  let room = 24e6;
  let count = 0;
  const wanted = /^(?:word\/(?:document|styles|header\d*|footer\d*)\.xml|word\/_rels\/document\.xml\.rels)$/;
  const parts = unzipSync(bytes, {
    filter: (file) => {
      if (!wanted.test(file.name)) return false;
      room -= file.originalSize;
      count += 1;
      if (room < 0 || count > 40) throw new RangeError('This file unpacks to more than any CV.');
      return true;
    },
  });
  const open = (name: string) => (parts[name] ? parseXml(strFromU8(parts[name]).replace(/^\ufeff/, '')) : undefined);

  const body = child(open('word/document.xml'), 'body');
  if (!body) throw new SyntaxError('This is a zip file without a Word document in it.');

  const styles = readStyles(open('word/styles.xml'));
  // Every section can bring its own headers. All but the last keep theirs in the paragraph they end with.
  const sections = [
    ...inside(body, ['p']).map((node) => child(child(node, 'pPr'), 'sectPr')),
    ...elements(body, 'sectPr'),
  ].filter((node) => node !== undefined);
  const targets = new Map(
    elements(open('word/_rels/document.xml.rels') ?? body, 'Relationship').map(({ attributes }) => [
      attributes.Id,
      attributes.Target,
    ]),
  );
  const margins = (kind: 'header' | 'footer') => {
    const references = sections.flatMap((section) => elements(section, `${kind}Reference`));
    const names = new Set(references.map((node) => targets.get(node.attributes.id)));
    return [...names].flatMap((name) => {
      const root = name && open(name.startsWith('/') ? name.slice(1) : `word/${name.replace(/^\.\//, '')}`);
      return root ? blocksOf(root, styles, kind) : [];
    });
  };

  return {
    blocks: [...margins('header'), ...blocksOf(body, styles), ...margins('footer')],
    sheet: sheetOf(sections.at(-1)),
  };
}

function sheetOf(section: Element | undefined): Sheet {
  const size = child(section, 'pgSz')?.attributes;
  const margin = child(section, 'pgMar')?.attributes;
  const points = (value: string | undefined, fallback: number, least: number, most: number) =>
    Number(value) > 0 ? Math.min(Math.max(Number(value) / 20, least), most) : fallback;
  // Between a postcard and a poster.
  const width = points(size?.w, 612, 240, 1700);
  const height = points(size?.h, 792, 240, 1700);
  return { width, height, margin: points(margin?.left, 72, 0, Math.min(width, height) / 5) };
}

function readStyles(root: Element | undefined): Map<string, Style> {
  const styles = new Map<string, Style>();
  const base = child(child(child(root, 'docDefaults'), 'rPrDefault'), 'rPr');
  styles.set('', styleFrom(base, undefined, { size: 11, bold: false, bullet: false, before: 0 }));
  // A style can be based on one that is defined later, so each is resolved when it is needed.
  const nodes = new Map((root ? elements(root, 'style') : []).map((node) => [node.attributes.styleId, node]));
  const resolve = (id: string, depth = 0): Style => {
    const known = styles.get(id);
    const node = nodes.get(id);
    if (known || !node || depth > 20) return known ?? styles.get('')!;
    const style = styleFrom(
      child(node, 'rPr'),
      child(node, 'pPr'),
      resolve(child(node, 'basedOn')?.attributes.val ?? '', depth + 1),
    );
    styles.set(id, style);
    return style;
  };
  for (const id of nodes.keys()) resolve(id);
  return styles;
}

function styleFrom(run: Element | undefined, paragraph: Element | undefined, base: Style): Style {
  const half = Number(child(run, 'sz')?.attributes.val);
  const before = Number(child(paragraph, 'spacing')?.attributes.before);
  return {
    size: half > 0 ? Math.min(Math.max(half / 2, 4), 144) : base.size,
    bold: isOn(run, 'b', base.bold),
    bullet: child(paragraph, 'numPr') !== undefined || base.bullet,
    before: before >= 0 ? Math.min(before / 20, 40) : base.before,
  };
}

function isOn(properties: Element | undefined, name: string, fallback = false): boolean {
  const node = child(properties, name);
  return node ? !['0', 'false', 'off'].includes(node.attributes.val) : fallback;
}

/** Never shown to a reader: what was deleted or moved away, and settings. */
const unseen = new Set([
  'del',
  'moveFrom',
  'pPr',
  'rPr',
  'sectPr',
  'sdtPr',
  'sdtEndPr',
  'tblPr',
  'tblGrid',
  'trPr',
  'tcPr',
]);

/**
 * The children that count, whatever stands around them. Word wraps text in content controls, links,
 * revisions and direction marks at every level. A wrapper that is not known here is opened too,
 * because losing text in silence is the one thing this reader must not do.
 */
function inside(node: Element, names: readonly string[]): Element[] {
  return elements(node).flatMap((item) => {
    if (names.includes(item.name)) return [item];
    // The same content for new and for old readers. Taking both would read its words twice.
    if (item.name === 'AlternateContent') {
      const one = child(item, 'Choice') ?? child(item, 'Fallback');
      return one ? inside(one, names) : [];
    }
    return unseen.has(item.name) ? [] : inside(item, names);
  });
}

function blocksOf(root: Element, styles: Map<string, Style>, part?: Part): Block[] {
  return inside(root, ['p', 'tbl']).flatMap((node) =>
    node.name === 'p' ? paragraph(node, styles, part) : [tableOf(node, styles, part)],
  );
}

function tableOf(node: Element, styles: Map<string, Style>, part?: Part): Block {
  return {
    kind: 'table',
    rows: inside(node, ['tr']).map((row) => inside(row, ['tc']).map((cell) => blocksOf(cell, styles, part))),
    widths: elements(child(node, 'tblGrid') ?? node, 'gridCol').map((column) => Number(column.attributes.w) || 1),
    rtl: isOn(child(node, 'tblPr'), 'bidiVisual'),
    ...(part ? { part } : {}),
  };
}

function paragraph(node: Element, styles: Map<string, Style>, part?: Part): Block[] {
  const properties = child(node, 'pPr');
  const named =
    styles.get(child(properties, 'pStyle')?.attributes.val ?? '') ?? styles.get('Normal') ?? styles.get('')!;
  const base = styleFrom(undefined, properties, named);
  const runs: Run[] = [];
  const extra: Block[] = [];
  for (const run of inside(node, ['r'])) readRun(run);

  const align = child(properties, 'jc')?.attributes.val;
  const stop =
    child(properties, 'tabs') &&
    elements(child(properties, 'tabs')!, 'tab').find((tab) => ['right', 'end'].includes(tab.attributes.val));
  const rtl = isOn(properties, 'bidi', readsRightToLeft(runs.map((run) => run.text)));
  const text: Block = {
    kind: 'text',
    runs,
    rtl,
    before: base.before,
    bullet: base.bullet,
    align: align === 'center' ? 'center' : align === 'end' || (align === 'right' && !rtl) ? 'end' : 'start',
    ...(stop ? { endStop: Number(stop.attributes.pos) / 20 } : {}),
    ...(part ? { part } : {}),
  };
  return [text, ...extra];

  function readRun(run: Element) {
    const { size, bold } = styleFrom(child(run, 'rPr'), undefined, base);
    let text = '';
    for (const item of elements(run)) {
      if (item.name === 't') text += textOf(item);
      else if (item.name === 'tab' || item.name === 'ptab') text += '\t';
      else if (item.name === 'br' || item.name === 'cr') text += '\n';
      else if (item.name === 'noBreakHyphen') text += '\u2011';
      else if (item.name === 'sym') text += symbolOf(item);
      else if (['drawing', 'pict', 'AlternateContent', 'object'].includes(item.name)) drawn(item);
    }
    if (text) runs.push({ text, size, bold });
  }

  function drawn(drawing: Element) {
    const holder = { name: 'r', attributes: {}, children: [drawing] };
    const found = inside(holder, ['txbxContent', 'blip', 'extent']);
    for (const box of found.filter((item) => item.name === 'txbxContent'))
      extra.push(...blocksOf(box, styles, 'textbox'));
    if (found.some((item) => item.name === 'blip')) {
      const size = found.find((item) => item.name === 'extent')?.attributes;
      const points = (value: string | undefined) => Math.min(Math.max((Number(value) || 914400) / 12700, 1), 1700);
      extra.push({ kind: 'picture', width: points(size?.cx), height: points(size?.cy) });
    }
  }
}

function symbolOf(node: Element): string {
  const code = Number.parseInt(node.attributes.char, 16);
  return code > 0 && code <= 0xffff ? String.fromCharCode(code) : '';
}
