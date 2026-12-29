import { decodeUtf8, encodeUtf8 } from "../internal/index.js";

const PRINTABLE_ASCII_MIN = 0x20;
const PRINTABLE_ASCII_MAX = 0x7e;

/**
 * XORs each byte of `input` with the byte at the same position in the
 * repeated `key` (i.e. `key[i % key.length]`).
 */
function xorBytes(input: Uint8Array, key: Uint8Array): Uint8Array {
  const result = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i++) {
    result[i] = input[i] ^ key[i % key.length];
  }
  return result;
}

/**
 * Converts raw bytes into a "binary string": one character per byte, with
 * every character in the range U+0000–U+00FF. This keeps arbitrary bytes
 * intact inside a JavaScript string so they can be passed to `xorDecrypt`
 * or `xorPrettyFormat`.
 */
function bytesToBinaryString(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let result = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    result += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return result;
}

function binaryStringToBytes(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code > 0xff) {
      throw new Error("Expected a binary string (characters U+0000 to U+00FF)");
    }
    bytes[i] = code;
  }
  return bytes;
}

/**
 * Encrypts text using the repeating-key XOR cipher.
 *
 * The text and key are encoded as UTF-8 and each text byte is XORed with
 * the next key byte (wrapping around). The result is returned as a binary
 * string (one character per byte) so that arbitrary byte values survive in
 * a JavaScript string; use `xorPrettyFormat` to display it and
 * `xorDecrypt` to recover the original text.
 *
 * An empty key leaves the text unchanged.
 */
export function xorEncrypt(text: string, key: string): string {
  if (key.length === 0) {
    return text;
  }

  return bytesToBinaryString(xorBytes(encodeUtf8(text), encodeUtf8(key)));
}

/**
 * Decrypts text produced by `xorEncrypt` using the repeating-key XOR cipher.
 *
 * `text` must be a binary string (characters U+0000 to U+00FF). The result
 * is decoded as UTF-8.
 *
 * An empty key leaves the text unchanged.
 */
export function xorDecrypt(text: string, key: string): string {
  if (key.length === 0) {
    return text;
  }

  return decodeUtf8(xorBytes(binaryStringToBytes(text), encodeUtf8(key)));
}

/**
 * Replaces characters in `text` that are outside the printable ASCII range
 * (U+0020 to U+007E, i.e. what is left of XOR output when the key is wrong)
 * with `replacement`, so the result can be displayed.
 */
export function xorPrettyFormat(text: string, replacement = "?"): string {
  const result: string[] = [];
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= PRINTABLE_ASCII_MIN && code <= PRINTABLE_ASCII_MAX) {
      result.push(ch);
    } else {
      result.push(replacement);
    }
  }
  return result.join("");
}
