import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decodeText } from '../src/core/decode';

const latin = (text: string) => Uint8Array.from(text, (character) => character.charCodeAt(0));
/** Arabic letters as the old Windows code page writes them. */
const arabicPage = (text: string) => {
  const table = new Map(
    Array.from({ length: 128 }, (_, index) => [
      new TextDecoder('windows-1256').decode(Uint8Array.of(index + 128)),
      index + 128,
    ]),
  );
  return Uint8Array.from(text, (character) => table.get(character) ?? character.charCodeAt(0));
};

test('text files are read in the alphabet they were written in', () => {
  const written = 'María Muñoz\nIngeniera de Producción, Málaga';
  assert.equal(decodeText(latin(written)), written);
  assert.equal(decodeText(latin('José')), 'José');
  assert.equal(decodeText(arabicPage('نورة السالم\nمهندسة بيانات')), 'نورة السالم\nمهندسة بيانات');
  assert.equal(decodeText(new TextEncoder().encode('María نورة')), 'María نورة');
  assert.equal(decodeText(Uint8Array.of(0xff, 0xfe, 0x46, 0x06)), 'ن');
});

test('an English CV with an Arabic name in it keeps the name', () => {
  const written = 'Noura Alsalem نورة السالم\nData engineer in Riyadh, ten years of experience with SQL and Python';
  assert.equal(decodeText(arabicPage(written)), written);
});
