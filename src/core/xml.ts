export interface Element {
  /** The name without its namespace prefix, which files are free to choose. */
  readonly name: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly (Element | string)[];
}

/**
 * A small XML reader for the parts of a Word file. It runs the same in a browser and in Node, and it
 * knows only the five built-in entities, so a hostile file cannot make it expand or fetch anything.
 */
export function parseXml(text: string): Element {
  const pattern =
    /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/gu;
  const root = { name: '', attributes: {}, children: [] as (Element | string)[] };
  const open = [{ tag: '', node: root }];
  let end = 0;

  for (const match of text.matchAll(pattern)) {
    if (match.index !== end) break;
    end = match.index + match[0].length;
    const [, data, closing, tag, attributes, empty, plain] = match;
    const parent = open.at(-1)!.node;

    if (closing !== undefined) {
      if (open.pop()!.tag !== closing) throw new SyntaxError(`Unexpected </${closing}>`);
    } else if (tag !== undefined) {
      const node = { name: local(tag), attributes: attributesOf(attributes), children: [] };
      parent.children.push(node);
      if (!empty) open.push({ tag, node });
    } else if (data !== undefined) parent.children.push(data);
    else if (plain !== undefined && (open.length > 1 || plain.trim())) parent.children.push(decode(plain));
  }

  const [first] = root.children.filter((child): child is Element => typeof child !== 'string');
  if (end !== text.length || open.length !== 1 || !first) throw new SyntaxError('The XML is not well formed.');
  return first;
}

export const elements = (node: Element, name?: string): Element[] =>
  node.children.filter((child): child is Element => typeof child !== 'string' && (!name || child.name === name));

export const child = (node: Element | undefined, name: string): Element | undefined => node && elements(node, name)[0];

export const textOf = (node: Element): string =>
  node.children.map((part) => (typeof part === 'string' ? part : textOf(part))).join('');

/** Characters that XML 1.0 does not allow would make Word refuse the whole file. */
export function escapeXml(text: string): string {
  return text
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const local = (tag: string) => tag.slice(tag.indexOf(':') + 1);

function attributesOf(text: string): Record<string, string> {
  return Object.fromEntries(
    [...text.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu)].map((match) => [
      local(match[1]),
      decode(match[2] ?? match[3]),
    ]),
  );
}

function decode(text: string): string {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/giu, (whole, hex, decimal, name) => {
    if (name) return named[name] ?? whole;
    const code = Number.parseInt(hex ?? decimal, hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}
