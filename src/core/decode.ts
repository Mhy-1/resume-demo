/**
 * Reads the bytes of a text file. New files are UTF-8 or say that they are UTF-16. Old ones say
 * nothing, and the same byte is "í" in the Western code page of Windows and "ي" in the Arabic one.
 */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    const arabic = new TextDecoder('windows-1256').decode(bytes);
    return holdsArabicWords(arabic) ? arabic : new TextDecoder('windows-1252').decode(bytes);
  }
}

/**
 * Read in the wrong page, "María" becomes Latin letters with a lone Arabic one among them. Real
 * Arabic comes in words of its own, even when most of the file is in English.
 */
function holdsArabicWords(text: string): boolean {
  const words = text.match(/[\p{L}\p{M}]+/gu) ?? [];
  const arabic = words.filter((word) => /^[\p{Script=Arabic}\p{M}]{2,}$/u.test(word)).length;
  const mixed = words.filter((word) => /\p{Script=Arabic}/u.test(word) && /\p{Script=Latin}/u.test(word)).length;
  return arabic > mixed;
}
