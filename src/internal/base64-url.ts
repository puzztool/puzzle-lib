/**
 * Dependency-free Base64URL (RFC 4648 §5) byte encoding and decoding.
 * Internal to puzzle-lib; not part of the public package exports.
 */

const B64_URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const B64_URL_LOOKUP = (() => {
  const table = new Int8Array(128).fill(-1);
  for (let i = 0; i < B64_URL_ALPHABET.length; i++) {
    table[B64_URL_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

export function toBase64Url(bytes: Uint8Array): string {
  let out = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64_URL_ALPHABET[(triple >> 18) & 0x3f];
    out += B64_URL_ALPHABET[(triple >> 12) & 0x3f];
    if (has1) out += B64_URL_ALPHABET[(triple >> 6) & 0x3f];
    if (has2) out += B64_URL_ALPHABET[triple & 0x3f];
  }
  return out;
}

export function fromBase64Url(str: string): Uint8Array {
  // Trim trailing '=' padding in O(n) without a regex to avoid polynomial
  // backtracking on long strings of '=' followed by a non-'=' character.
  let end = str.length;
  while (end > 0 && str.charCodeAt(end - 1) === 61) {
    end--;
  }
  const clean = end === str.length ? str : str.slice(0, end);
  if (clean.length % 4 === 1) {
    throw new Error("Invalid Base64URL length");
  }
  const outLen = Math.floor((clean.length * 3) / 4);
  const bytes = new Uint8Array(outLen);
  let outIdx = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const decodeChar = (pos: number): number => {
      const code = clean.charCodeAt(pos);
      if (code >= 128) throw new Error("Invalid Base64URL character");
      const val = B64_URL_LOOKUP[code];
      if (val === -1) throw new Error("Invalid Base64URL character");
      return val;
    };
    const c0 = decodeChar(i);
    const c1 = decodeChar(i + 1);
    const has2 = i + 2 < clean.length;
    const has3 = i + 3 < clean.length;
    const c2 = has2 ? decodeChar(i + 2) : 0;
    const c3 = has3 ? decodeChar(i + 3) : 0;
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    bytes[outIdx++] = (triple >> 16) & 0xff;
    if (has2) bytes[outIdx++] = (triple >> 8) & 0xff;
    if (has3) bytes[outIdx++] = triple & 0xff;
  }
  return bytes;
}
