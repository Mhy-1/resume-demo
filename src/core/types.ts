/** Points, 72 to the inch, measured from the top left corner of the page. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** One run of text, exactly as a file hands it over. Its place in the list is its place in the file. */
export interface TextItem extends Box {
  readonly text: string;
  readonly page: number;
  readonly size: number;
  readonly font: string;
  readonly rtl: boolean;
  readonly part?: Part;
}

/** Where a word processor keeps a run, when that is not the body of the document. */
export type Part = 'header' | 'footer' | 'table' | 'textbox';

export interface Picture extends Box {
  readonly page: number;
}

/** The one input of the engine. The PDF, Word and text readers all produce it. */
export interface Source {
  readonly format: 'pdf' | 'docx' | 'txt';
  readonly pages: readonly { readonly width: number; readonly height: number }[];
  readonly items: readonly TextItem[];
  readonly pictures: readonly Picture[];
}

export interface Word extends Box {
  /** Position in the stored order, counted from zero. */
  readonly id: number;
  readonly page: number;
  /** The characters in the order the file stores them. */
  readonly stored: string;
  /** The same characters in the order they are seen, with Arabic letter shapes turned back into letters. */
  readonly seen: string;
  readonly size: number;
  readonly font: string;
  readonly rtl: boolean;
  readonly part?: Part;
}

export const right = (box: Box) => box.x + box.width;
export const bottom = (box: Box) => box.y + box.height;
export const middle = (box: Box) => box.y + box.height / 2;

export function around(boxes: readonly Box[]): Box {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map(right)) - x,
    height: Math.max(...boxes.map(bottom)) - y,
  };
}
