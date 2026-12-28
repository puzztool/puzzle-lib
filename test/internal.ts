import { describe, it, expect } from "vitest";
import {
  decodeUtf8,
  encodeUtf8,
  fromBase64Url,
  lzCompress,
  lzDecompress,
  toBase64Url,
} from "../src/internal/index.js";

describe("internal Base64URL", () => {
  it("roundtrips empty and arbitrary byte arrays of all remainder lengths", () => {
    const cases = [
      new Uint8Array([]),
      new Uint8Array([0]),
      new Uint8Array([0, 255]),
      new Uint8Array([0, 128, 255]),
      new Uint8Array([0xfb, 0xff, 0xbf, 0x3e, 0x3f]), // exercises '-' and '_'
      Uint8Array.from({ length: 256 }, (_, i) => i),
    ];
    for (const input of cases) {
      const encoded = toBase64Url(input);
      expect(encoded).not.toMatch(/[+/=]/);
      expect(fromBase64Url(encoded)).toEqual(input);
    }
  });

  it("accepts optional trailing padding", () => {
    const bytes = encodeUtf8("hi");
    const encoded = toBase64Url(bytes);
    expect(fromBase64Url(encoded + "=")).toEqual(bytes);
    expect(fromBase64Url(encoded + "==")).toEqual(bytes);
  });

  it("rejects invalid lengths and characters", () => {
    expect(() => fromBase64Url("A")).toThrow(/Invalid Base64URL length/);
    expect(() => fromBase64Url("AB+C")).toThrow(/Invalid Base64URL character/);
    expect(() => fromBase64Url("AB/C")).toThrow(/Invalid Base64URL character/);
    expect(() => fromBase64Url("AB\u00ffC")).toThrow(
      /Invalid Base64URL character/,
    );
  });
});

describe("internal LZ77", () => {
  it("roundtrips empty, short, repeated, and structured payloads", () => {
    const cases = [
      new Uint8Array([]),
      encodeUtf8("a"),
      encodeUtf8("abc"),
      encodeUtf8("A".repeat(200)), // overlapping RLE back-references (dist < len)
      encodeUtf8("the quick brown fox ".repeat(50)),
      Uint8Array.from({ length: 5000 }, (_, i) => (i * 31) % 256), // > 4095 window
    ];
    for (const input of cases) {
      const compressed = lzCompress(input);
      expect(lzDecompress(compressed)).toEqual(input);
    }
  });

  it("compresses repetitive input smaller than the raw bytes", () => {
    const input = encodeUtf8('{"cells":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}');
    const compressed = lzCompress(input);
    expect(compressed.length).toBeLessThan(input.length);
    expect(lzDecompress(compressed)).toEqual(input);
  });

  it("rejects corrupt streams, invalid back-references, and oversized output", () => {
    // Truncated back-reference (flags=1, only 1 byte follows)
    expect(() => lzDecompress(new Uint8Array([0x01, 0x00]))).toThrow(
      /Corrupt compressed data/,
    );
    // Zero distance back-reference
    expect(() => lzDecompress(new Uint8Array([0x01, 0x00, 0x00]))).toThrow(
      /Invalid back-reference/,
    );
    // Distance exceeding output buffer
    expect(() =>
      lzDecompress(new Uint8Array([0x02, 0x41, 0x00, 0x05])),
    ).toThrow(/Invalid back-reference/);
    // Exceeds custom maxBytes limit
    const compressed = lzCompress(encodeUtf8("A".repeat(100)));
    expect(() => lzDecompress(compressed, 50)).toThrow(
      /Decompressed data exceeds size limit/,
    );
  });
});

describe("internal UTF-8", () => {
  it("roundtrips ASCII and multibyte Unicode strings", () => {
    const text = "Sudoku — 日本語 & 🎲";
    expect(decodeUtf8(encodeUtf8(text))).toBe(text);
  });
});
