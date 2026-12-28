/**
 * Runtime-safe UTF-8 encoding/decoding using the WHATWG TextEncoder and
 * TextDecoder globals (standard in Node 20+ and modern browsers) without
 * requiring lib.dom or @types/node in tsconfig.
 * Internal to puzzle-lib; not part of the public package exports.
 */

interface RuntimeTextEncoder {
  encode(input: string): Uint8Array;
}

interface RuntimeTextDecoder {
  decode(input: Uint8Array): string;
}

export function encodeUtf8(text: string): Uint8Array {
  const Ctor = (
    globalThis as unknown as { TextEncoder: new () => RuntimeTextEncoder }
  ).TextEncoder;
  return new Ctor().encode(text);
}

export function decodeUtf8(bytes: Uint8Array): string {
  const Ctor = (
    globalThis as unknown as { TextDecoder: new () => RuntimeTextDecoder }
  ).TextDecoder;
  return new Ctor().decode(bytes);
}
