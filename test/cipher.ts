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
  isValidAffineKey,
  modInverse,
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
    it("accepts the multipliers coprime to 26", () => {
      for (const a of [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25]) {
        expect(isValidAffineKey(a)).toBe(true);
      }
    });

    it("rejects everything else", () => {
      for (const a of [
        0,
        2,
        4,
        6,
        8,
        10,
        12,
        13,
        14,
        26,
        52,
        5.5,
        Number.NaN,
      ]) {
        expect(isValidAffineKey(a)).toBe(false);
      }
    });

    it("normalizes values outside 1..25", () => {
      expect(isValidAffineKey(-1)).toBe(true);
      expect(isValidAffineKey(27)).toBe(true);
      expect(isValidAffineKey(-2)).toBe(false);
    });
  });

  describe("modInverse", () => {
    it("returns the inverse of every valid affine key", () => {
      const expected: [number, number][] = [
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
      for (const [a, inverse] of expected) {
        expect(modInverse(a, 26)).toBe(inverse);
        expect((a * inverse) % 26).toBe(1);
      }
    });

    it("works for other moduli and negative values", () => {
      expect(modInverse(7, 40)).toBe(23);
      expect(modInverse(-1, 26)).toBe(25);
      expect(modInverse(3, 7)).toBe(5);
    });

    it("throws when there is no inverse", () => {
      expect(() => modInverse(2, 26)).toThrow();
      expect(() => modInverse(13, 26)).toThrow();
      expect(() => modInverse(5, 0)).toThrow();
      expect(() => modInverse(5, -3)).toThrow();
      expect(() => modInverse(2.5, 26)).toThrow();
    });
  });

  describe("affineEncrypt / affineDecrypt", () => {
    it("encrypt - Basic tests", () => {
      expect(affineEncrypt("AFFINE CIPHER", 5, 8)).toBe("IHHWVC SWFRCP");
      expect(affineEncrypt("Affine Cipher", 5, 8)).toBe("Ihhwvc Swfrcp");
      expect(affineEncrypt("ATTACK AT DAWN", 3, 7)).toBe("HMMHNL HM QHVU");
      expect(affineEncrypt("abc", 1, 0)).toBe("abc");
    });

    it("decrypt - Basic tests", () => {
      expect(affineDecrypt("IHHWVC SWFRCP", 5, 8)).toBe("AFFINE CIPHER");
      expect(affineDecrypt("Ihhwvc Swfrcp", 5, 8)).toBe("Affine Cipher");
      expect(affineDecrypt("HMMHNL HM QHVU", 3, 7)).toBe("ATTACK AT DAWN");
      expect(affineDecrypt("abc", 1, 0)).toBe("abc");
    });

    it("encrypt/decrypt - Round trips every valid multiplier", () => {
      const text = "The Quick Brown Fox! 123";
      for (const a of [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25]) {
        for (const b of [-26, -5, 0, 1, 7, 25, 99]) {
          expect(affineDecrypt(affineEncrypt(text, a, b), a, b)).toBe(text);
        }
      }
    });

    it("leaves non-letter characters unchanged", () => {
      expect(affineEncrypt("a1 b2, c3!", 5, 8)).toBe("i1 n2, s3!");
    });

    it("normalizes negative and large values", () => {
      expect(affineEncrypt("abc", 5, -18)).toBe(affineEncrypt("abc", 5, 8));
      expect(affineEncrypt("abc", 31, 8)).toBe(affineEncrypt("abc", 5, 8));
      expect(affineEncrypt("abc", -1, 8)).toBe("ihg");
    });

    it("encrypt/decrypt - Empty", () => {
      expect(affineEncrypt("", 5, 8)).toBe("");
      expect(affineDecrypt("", 5, 8)).toBe("");
    });

    it("matches caesarRotate when the multiplier is 1", () => {
      const text = "The Quick Brown Fox! 123";
      for (const b of [0, 1, 5, 13, 25]) {
        expect(affineEncrypt(text, 1, b)).toBe(caesarRotate(text, b));
      }
    });

    it("rejects multipliers that are not coprime to 26", () => {
      for (const a of [0, 2, 4, 13, 26, 5.5]) {
        expect(() => affineEncrypt("abc", a, 8)).toThrow();
        expect(() => affineDecrypt("abc", a, 8)).toThrow();
      }
      expect(() => affineEncrypt("abc", Number.NaN, 8)).toThrow();
    });
  });
});
