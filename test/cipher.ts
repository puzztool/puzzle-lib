import { describe, it, expect } from "vitest";
import {
  caesarRotate,
  caesarRotations,
  vigenereEncrypt,
  vigenereDecrypt,
  autokeyEncrypt,
  autokeyDecrypt,
  rotateLetter,
  isAlpha,
  xorEncrypt,
  xorDecrypt,
  xorPrettyFormat,
} from "../src/cipher/index.js";

describe("Cipher", () => {
  describe("isAlpha", () => {
    it("returns true for letters", () => {
      expect(isAlpha("a")).toBe(true);
      expect(isAlpha("z")).toBe(true);
      expect(isAlpha("A")).toBe(true);
      expect(isAlpha("Z")).toBe(true);
      expect(isAlpha("m")).toBe(true);
    });

    it("returns false for non-letters", () => {
      expect(isAlpha("0")).toBe(false);
      expect(isAlpha(" ")).toBe(false);
      expect(isAlpha("!")).toBe(false);
      expect(isAlpha("@")).toBe(false);
    });
  });

  describe("rotateLetter", () => {
    it("rotates lowercase", () => {
      expect(rotateLetter("a", 1)).toBe("b");
      expect(rotateLetter("z", 1)).toBe("a");
      expect(rotateLetter("a", 13)).toBe("n");
    });

    it("rotates uppercase", () => {
      expect(rotateLetter("A", 1)).toBe("B");
      expect(rotateLetter("Z", 1)).toBe("A");
      expect(rotateLetter("A", 13)).toBe("N");
    });

    it("preserves non-alpha characters", () => {
      expect(rotateLetter(" ", 5)).toBe(" ");
      expect(rotateLetter("!", 13)).toBe("!");
      expect(rotateLetter("0", 1)).toBe("0");
    });

    it("handles negative rotation", () => {
      expect(rotateLetter("b", -1)).toBe("a");
      expect(rotateLetter("a", -1)).toBe("z");
    });
  });

  describe("caesarRotate", () => {
    it("Basic tests", () => {
      expect(caesarRotate("abc", 0)).toBe("abc");
      expect(caesarRotate("abc", 1)).toBe("bcd");
      expect(caesarRotate("abc", 13)).toBe("nop");
      expect(caesarRotate("abc", 25)).toBe("zab");
    });

    it("Advanced", () => {
      expect(caesarRotate("abc", 26)).toBe("abc");
      expect(caesarRotate("abc", 13 + 26)).toBe("nop");
      expect(caesarRotate("abc", -1)).toBe("zab");
      expect(caesarRotate("abc", -26)).toBe("abc");
    });

    it("Empty", () => {
      expect(caesarRotate("", 0)).toBe("");
      expect(caesarRotate("", 13)).toBe("");
      expect(caesarRotate("a", 0)).toBe("a");
      expect(caesarRotate("a", 13)).toBe("n");
    });

    it("Different text", () => {
      expect(caesarRotate("abc", 13)).toBe("nop");
      expect(caesarRotate("bcd", 13)).toBe("opq");
    });
  });

  describe("caesarRotations", () => {
    it("Basic tests", () => {
      const rotations = caesarRotations("abc");

      expect(rotations[0]).toBe("abc");
      expect(rotations[1]).toBe("bcd");
      expect(rotations[13]).toBe("nop");
      expect(rotations[25]).toBe("zab");

      expect(rotations[-1]).toBe(undefined);
      expect(rotations[26]).toBe(undefined);
    });

    it("Empty", () => {
      expect(caesarRotations("").length).toBe(26);
      expect(caesarRotations("a").length).toBe(26);
    });
  });

  describe("vigenereEncrypt / vigenereDecrypt", () => {
    it("encrypt - Basic tests", () => {
      expect(vigenereEncrypt("ATTACKATDAWN", "LEMON")).toBe("LXFOPVEFRNHR");
      expect(vigenereEncrypt("ATTACKATDAWN", "LEMONLEMON")).toBe(
        "LXFOPVEFRNHR",
      );
      expect(vigenereEncrypt("ATTACK AT DAWN", "LEMON")).toBe("LXFOPV EF RNHR");
    });

    it("decrypt - Basic tests", () => {
      expect(vigenereDecrypt("LXFOPVEFRNHR", "LEMON")).toBe("ATTACKATDAWN");
      expect(vigenereDecrypt("LXFOPVEFRNHR", "LEMONLEMON")).toBe(
        "ATTACKATDAWN",
      );
      expect(vigenereDecrypt("LXFOPV EF RNHR", "LEMON")).toBe("ATTACK AT DAWN");
    });

    it("encrypt/decrypt - Empty", () => {
      expect(vigenereEncrypt("", "")).toBe("");
      expect(vigenereDecrypt("", "")).toBe("");

      expect(vigenereEncrypt("ATTACKATDAWN", "")).toBe("ATTACKATDAWN");
      expect(vigenereDecrypt("ATTACKATDAWN", "")).toBe("ATTACKATDAWN");

      expect(vigenereEncrypt("ATTACK AT DAWN", "")).toBe("ATTACK AT DAWN");
      expect(vigenereDecrypt("ATTACK AT DAWN", "")).toBe("ATTACK AT DAWN");

      expect(vigenereEncrypt("", "LEMON")).toBe("");
      expect(vigenereDecrypt("", "LEMON")).toBe("");
    });
  });

  describe("autokeyEncrypt / autokeyDecrypt", () => {
    it("encrypt - Basic tests", () => {
      expect(autokeyEncrypt("ATTACKATDAWN", "QUEENLY")).toBe("QNXEPVYTWTWP");
      expect(autokeyEncrypt("ATTACK AT DAWN", "QUEENLY")).toBe(
        "QNXEPV YT WTWP",
      );
    });

    it("decrypt - Basic tests", () => {
      expect(autokeyDecrypt("QNXEPVYTWTWP", "QUEENLY")).toBe("ATTACKATDAWN");
      expect(autokeyDecrypt("QNXEPV YT WTWP", "QUEENLY")).toBe(
        "ATTACK AT DAWN",
      );
    });

    it("encrypt/decrypt - Empty", () => {
      expect(autokeyEncrypt("", "")).toBe("");
      expect(autokeyDecrypt("", "")).toBe("");

      expect(autokeyEncrypt("ATTACKATDAWN", "")).toBe("ATTACKATDAWN");
      expect(autokeyDecrypt("ATTACKATDAWN", "")).toBe("ATTACKATDAWN");

      expect(autokeyEncrypt("ATTACK AT DAWN", "")).toBe("ATTACK AT DAWN");
      expect(autokeyDecrypt("ATTACK AT DAWN", "")).toBe("ATTACK AT DAWN");

      expect(autokeyEncrypt("", "QUEENLY")).toBe("");
      expect(autokeyDecrypt("", "QUEENLY")).toBe("");
    });
  });
  describe("xorEncrypt / xorDecrypt", () => {
    it("encrypt - Basic tests", () => {
      expect(xorEncrypt("HELLO", "k")).toBe("#.''$");
      expect(xorEncrypt("hello", "key")).toBe("\u0003\u0000\u0015\u0007\n");
      expect(xorEncrypt("ATTACK AT DAWN", "LEMON")).toBe(
        "\r\u0011\u0019\u000e\r\u0007e\f\u001bn\b\u0004\u001a\u0001",
      );
    });

    it("decrypt - Basic tests", () => {
      expect(xorDecrypt("#.''$", "k")).toBe("HELLO");
      expect(xorDecrypt("\u0003\u0000\u0015\u0007\n", "key")).toBe("hello");
      expect(
        xorDecrypt(
          "\r\u0011\u0019\u000e\r\u0007e\f\u001bn\b\u0004\u001a\u0001",
          "LEMON",
        ),
      ).toBe("ATTACK AT DAWN");
    });

    it("encrypt/decrypt - Round trips UTF-8 text", () => {
      const text = "Hello, 世界! 🌍";
      const key = "密码";
      expect(xorDecrypt(xorEncrypt(text, key), key)).toBe(text);
    });

    it("preserves every byte of the input, including NUL and U+00FF", () => {
      const text = "\u0000\u00ff";
      const ciphertext = xorEncrypt(text, "k");
      expect(ciphertext.length).toBe(3);
      expect(xorDecrypt(ciphertext, "k")).toBe(text);
    });

    it("encrypt/decrypt - Empty", () => {
      expect(xorEncrypt("", "")).toBe("");
      expect(xorDecrypt("", "")).toBe("");

      expect(xorEncrypt("ATTACKATDAWN", "")).toBe("ATTACKATDAWN");
      expect(xorDecrypt("ATTACKATDAWN", "")).toBe("ATTACKATDAWN");

      expect(xorEncrypt("", "KEY")).toBe("");
      expect(xorDecrypt("", "KEY")).toBe("");
    });

    it("rejects ciphertext that is not a binary string", () => {
      expect(() => xorDecrypt("你好", "key")).toThrow();
    });
  });

  describe("xorPrettyFormat", () => {
    it("keeps printable ASCII untouched", () => {
      expect(xorPrettyFormat("#.''$")).toBe("#.''$");
    });

    it("replaces unprintable characters with ? by default", () => {
      expect(xorPrettyFormat(xorEncrypt("hello", "key"))).toBe("?????");
      expect(xorPrettyFormat(xorEncrypt("ATTACK AT DAWN", "LEMON"))).toBe(
        "??????e??n????",
      );
    });

    it("replaces with a provided glyph", () => {
      expect(xorPrettyFormat(xorEncrypt("hello", "key"), "\uFFFD")).toBe(
        "\uFFFD\uFFFD\uFFFD\uFFFD\uFFFD",
      );
      expect(xorPrettyFormat("a\u0000b\u007fc", "·")).toBe("a·b·c");
    });

    it("handles empty input", () => {
      expect(xorPrettyFormat("")).toBe("");
    });
  });
});
