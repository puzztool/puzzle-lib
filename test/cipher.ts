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
  affineEncrypt,
  affineDecrypt,
  modInverse,
  isValidAffineKey,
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

  describe("isValidAffineKey", () => {
    it("accepts all values in 0..25 coprime with 26", () => {
      const validKeys = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];
      for (const a of validKeys) {
        expect(isValidAffineKey(a)).toBe(true);
      }
    });

    it("rejects all values in 0..25 not coprime with 26", () => {
      const invalidKeys = [0, 2, 4, 6, 8, 10, 12, 13, 14, 16, 18, 20, 22, 24];
      for (const a of invalidKeys) {
        expect(isValidAffineKey(a)).toBe(false);
      }
    });

    it("handles negative, large, and non-integer values", () => {
      expect(isValidAffineKey(-1)).toBe(true);
      expect(isValidAffineKey(-5)).toBe(true);
      expect(isValidAffineKey(27)).toBe(true);
      expect(isValidAffineKey(31)).toBe(true);

      expect(isValidAffineKey(-2)).toBe(false);
      expect(isValidAffineKey(-13)).toBe(false);
      expect(isValidAffineKey(26)).toBe(false);
      expect(isValidAffineKey(52)).toBe(false);
      expect(isValidAffineKey(1.5)).toBe(false);
      expect(isValidAffineKey(Number.NaN)).toBe(false);
      expect(isValidAffineKey(Number.POSITIVE_INFINITY)).toBe(false);
      expect(isValidAffineKey(Number.NEGATIVE_INFINITY)).toBe(false);
    });
  });

  describe("modInverse", () => {
    it("computes modular inverses mod 26 for all valid keys", () => {
      const pairs: [number, number][] = [
        [1, 1],
        [3, 9],
        [5, 21],
        [7, 15],
        [9, 3],
        [11, 19],
        [15, 7],
        [17, 23],
        [19, 11],
        [21, 5],
        [23, 17],
        [25, 25],
      ];

      for (const [a, expected] of pairs) {
        expect(modInverse(a, 26)).toBe(expected);
        expect((a * modInverse(a, 26)) % 26).toBe(1);
      }
    });

    it("works for arbitrary moduli and negative or large inputs", () => {
      expect(modInverse(3, 11)).toBe(4);
      expect(modInverse(10, 17)).toBe(12);
      expect(modInverse(7, 10)).toBe(3);
      expect(modInverse(1, 1)).toBe(0);
      expect(modInverse(5, 1)).toBe(0);
      expect(modInverse(-5, 26)).toBe(5);
      expect(modInverse(-1, 26)).toBe(25);
      expect(modInverse(31, 26)).toBe(21);
    });

    it("throws on invalid or non-coprime inputs", () => {
      expect(() => modInverse(0, 26)).toThrow(RangeError);
      expect(() => modInverse(2, 26)).toThrow(RangeError);
      expect(() => modInverse(13, 26)).toThrow(RangeError);
      expect(() => modInverse(6, 9)).toThrow(RangeError);
      expect(() => modInverse(5, 0)).toThrow(RangeError);
      expect(() => modInverse(5, -26)).toThrow(RangeError);
      expect(() => modInverse(1.5, 26)).toThrow(RangeError);
      expect(() => modInverse(5, 26.5)).toThrow(RangeError);
      expect(() => modInverse(Number.NaN, 26)).toThrow(RangeError);
    });
  });

  describe("affineEncrypt / affineDecrypt", () => {
    it("encrypts and decrypts known test vectors", () => {
      expect(affineEncrypt("AFFINE CIPHER", 5, 8)).toBe("IHHWVC SWFRCP");
      expect(affineDecrypt("IHHWVC SWFRCP", 5, 8)).toBe("AFFINE CIPHER");

      expect(affineEncrypt("ABCDEFGHIJKLMNOPQRSTUVWXYZ", 25, 25)).toBe(
        "ZYXWVUTSRQPONMLKJIHGFEDCBA",
      );
      expect(affineDecrypt("ZYXWVUTSRQPONMLKJIHGFEDCBA", 25, 25)).toBe(
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
      );

      expect(affineEncrypt("Hello, World! 123", 5, 8)).toBe(
        "Rclla, Oaplx! 123",
      );
      expect(affineDecrypt("Rclla, Oaplx! 123", 5, 8)).toBe(
        "Hello, World! 123",
      );
    });

    it("handles empty text and non-alpha characters", () => {
      expect(affineEncrypt("", 5, 8)).toBe("");
      expect(affineDecrypt("", 5, 8)).toBe("");
      expect(affineEncrypt("12345 !@#", 7, 3)).toBe("12345 !@#");
      expect(affineDecrypt("12345 !@#", 7, 3)).toBe("12345 !@#");
    });

    it("handles negative and large keys", () => {
      expect(affineEncrypt("AFFINE CIPHER", 5, 34)).toBe("IHHWVC SWFRCP");
      expect(affineEncrypt("AFFINE CIPHER", 5, -18)).toBe("IHHWVC SWFRCP");
      expect(affineEncrypt("AFFINE CIPHER", 31, 8)).toBe("IHHWVC SWFRCP");
      expect(affineEncrypt("AFFINE CIPHER", -21, 8)).toBe("IHHWVC SWFRCP");

      expect(affineDecrypt("IHHWVC SWFRCP", 5, 34)).toBe("AFFINE CIPHER");
      expect(affineDecrypt("IHHWVC SWFRCP", 5, -18)).toBe("AFFINE CIPHER");
      expect(affineDecrypt("IHHWVC SWFRCP", 31, 8)).toBe("AFFINE CIPHER");
      expect(affineDecrypt("IHHWVC SWFRCP", -21, 8)).toBe("AFFINE CIPHER");
    });

    it("round-trips for all valid a and b in -100..100", () => {
      const validKeys = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];
      const sample = "The Quick Brown Fox Jumps Over 13 Lazy Dogs!";

      for (const a of validKeys) {
        for (let b = -100; b <= 100; b++) {
          const encrypted = affineEncrypt(sample, a, b);
          expect(affineDecrypt(encrypted, a, b)).toBe(sample);
        }
      }
    });

    it("matches caesarRotate when a = 1", () => {
      const sample = "Hello, World! AbCdEfGzZ 09";
      for (let b = -52; b <= 52; b++) {
        expect(affineEncrypt(sample, 1, b)).toBe(caesarRotate(sample, b));
        expect(affineDecrypt(sample, 1, b)).toBe(caesarRotate(sample, -b));
      }
    });

    it("throws on invalid keys", () => {
      const invalidA = [0, 2, 4, 6, 8, 10, 12, 13, 14, 26, -2, -13, 1.5];
      for (const a of invalidA) {
        expect(() => affineEncrypt("HELLO", a, 5)).toThrow(RangeError);
        expect(() => affineDecrypt("HELLO", a, 5)).toThrow(RangeError);
        expect(() => affineEncrypt("", a, 5)).toThrow(RangeError);
        expect(() => affineDecrypt("", a, 5)).toThrow(RangeError);
      }

      expect(() => affineEncrypt("HELLO", Number.NaN, 5)).toThrow(RangeError);
      expect(() => affineDecrypt("HELLO", Number.NaN, 5)).toThrow(RangeError);
      expect(() => affineEncrypt("HELLO", 5, 1.5)).toThrow(RangeError);
      expect(() => affineDecrypt("HELLO", 5, 1.5)).toThrow(RangeError);
      expect(() => affineEncrypt("HELLO", 5, Number.NaN)).toThrow(RangeError);
      expect(() => affineDecrypt("HELLO", 5, Number.NaN)).toThrow(RangeError);
    });
  });
});
