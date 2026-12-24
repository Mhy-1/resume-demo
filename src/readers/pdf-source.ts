import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

import type { Picture, Source, TextItem } from '../core/types';

type Matrix = readonly [number, number, number, number, number, number];

/** More pages than any CV has. Beyond this the file is something else, and the page says so. */
export const pageLimit = 8;

/** Takes the text of a PDF in stored order, with its place on the page, and where its pictures are. */
export async function readPdf(file: PDFDocumentProxy, ops: Record<string, number>): Promise<Source> {
  const pages: Source['pages'][number][] = [];
  const items: TextItem[] = [];
  const pictures: Picture[] = [];

  for (let page = 0; page < Math.min(file.numPages, pageLimit); page += 1) {
    const sheet = await file.getPage(page + 1);
    const { width, height } = sheet.getViewport({ scale: 1 });
    pages.push({ width: round(width), height: round(height) });
    items.push(...(await textOf(sheet, page)));
    pictures.push(...(await picturesOf(sheet, page, ops)));
  }
  return { format: 'pdf', pages, items, pictures };
}

async function textOf(sheet: PDFPageProxy, page: number): Promise<TextItem[]> {
  const view = sheet.getViewport({ scale: 1 });
  const { items } = await sheet.getTextContent();
  return items.flatMap((item) => {
    if (!('str' in item) || !item.str.trim()) return [];
    const [a, b, c, d, x, baseline] = multiply(
      view.transform as unknown as Matrix,
      item.transform as unknown as Matrix,
    );
    const size = Math.hypot(c, d) || Math.hypot(a, b);
    return [
      {
        text: item.str,
        page,
        x: round(x),
        y: round(baseline - size * 0.8),
        width: round(item.width),
        height: round(size),
        size: round(size),
        font: item.fontName,
        rtl: item.dir === 'rtl',
      },
    ];
  });
}

/** Walks the drawing commands and keeps the place of every picture that is painted. */
async function picturesOf(sheet: PDFPageProxy, page: number, ops: Record<string, number>): Promise<Picture[]> {
  const { fnArray, argsArray } = await sheet.getOperatorList();
  const paints = new Set([ops.paintImageXObject, ops.paintInlineImageXObject, ops.paintImageMaskXObject]);
  const pictures: Picture[] = [];
  const saved: Matrix[] = [];
  let matrix = sheet.getViewport({ scale: 1 }).transform as unknown as Matrix;

  fnArray.forEach((command, index) => {
    if (command === ops.save || command === ops.paintFormXObjectBegin) saved.push(matrix);
    if (command === ops.restore || command === ops.paintFormXObjectEnd) matrix = saved.pop() ?? matrix;
    if (command === ops.transform) matrix = multiply(matrix, argsArray[index] as Matrix);
    if (command === ops.paintFormXObjectBegin && argsArray[index]?.[0])
      matrix = multiply(matrix, argsArray[index][0] as Matrix);
    if (!paints.has(command)) return;

    const corners = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ].map(([u, v]) => [matrix[0] * u + matrix[2] * v + matrix[4], matrix[1] * u + matrix[3] * v + matrix[5]]);
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    pictures.push({
      page,
      x: round(x),
      y: round(y),
      width: round(Math.max(...xs) - x),
      height: round(Math.max(...ys) - y),
    });
  });
  return pictures;
}

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

const round = (value: number) => Math.round(value * 100) / 100;
