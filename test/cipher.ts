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
  playfairEncrypt,
  playfairDecrypt,
  buildPlayfairGrid,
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
  describe("buildPlayfairGrid", () => {
    it("builds the 5x5 grid from the keyword", () => {
      expect(buildPlayfairGrid("playfair example")).toEqual([
        ["P", "L", "A", "Y", "F"],
        ["I", "R", "E", "X", "M"],
        ["B", "C", "D", "G", "H"],
        ["K", "N", "O", "Q", "S"],
        ["T", "U", "V", "W", "Z"],
      ]);
    });

    it("deduplicates keyword letters and folds J into I", () => {
      expect(buildPlayfairGrid("aabbcc")).toEqual(buildPlayfairGrid("abc"));
      const grid = buildPlayfairGrid("jump");
      expect(grid.flat()).not.toContain("J");
      expect(grid.flat()).toContain("I");
      expect(grid[0].slice(0, 4)).toEqual(["I", "U", "M", "P"]);
    });

    it("works with an empty keyword", () => {
      const grid = buildPlayfairGrid("");
      expect(grid).toHaveLength(5);
      expect(grid.flat()).toHaveLength(25);
      expect(grid[0]).toEqual(["A", "B", "C", "D", "E"]);
      expect(grid[4]).toEqual(["V", "W", "X", "Y", "Z"]);
    });
  });

  describe("playfairEncrypt / playfairDecrypt", () => {
    const KEY = "playfair example";

    it("encrypt - Basic tests", () => {
      expect(playfairEncrypt("Hide the gold in the tree stump", KEY)).toBe(
        "BMODZBXDNABEKUDMUIXMMOUVIF",
      );
      expect(playfairEncrypt("instruments", "monarchy")).toBe("GATLMZCLRQXA");
    });

    it("decrypt - Basic tests", () => {
      expect(playfairDecrypt("BMODZBXDNABEKUDMUIXMMOUVIF", KEY)).toBe(
        "HIDETHEGOLDINTHETREXESTUMP",
      );
      expect(playfairDecrypt("GATLMZCLRQXA", "monarchy")).toBe("INSTRUMENTSX");
    });

    it("treats J as I and drops non-letters", () => {
      expect(playfairEncrypt("Jumps, 123!", "monarchy")).toBe(
        playfairEncrypt("IUMPS", "monarchy"),
      );
      expect(playfairEncrypt("a b", "key")).toBe(playfairEncrypt("ab", "key"));
    });

    it("inserts the filler between doubled letters and pads an odd tail", () => {
      // "AAB" becomes the digraphs AQ and AB, exactly as "AQAB" does.
      expect(playfairEncrypt("AAB", "key", "Q")).toBe(
        playfairEncrypt("AQAB", "key", "Q"),
      );
      // A trailing odd letter is padded with the filler, as if it were typed.
      expect(playfairEncrypt("A", KEY)).toBe(playfairEncrypt("AX", KEY));
    });

    it("encrypt/decrypt - Round trips letters with fillers kept", () => {
      const plain = "THEQUICKBROWNFOXJUMPEDOVERTHELAZYDOG";
      const cipher = playfairEncrypt(plain, KEY);
      expect(playfairDecrypt(cipher, KEY)).toBe(
        "THEQUICKBROWNFOXIUMPEDOVERTHELAZYDOG",
      );
    });

    it("encrypt/decrypt - Empty", () => {
      expect(playfairEncrypt("", KEY)).toBe("");
      expect(playfairDecrypt("", KEY)).toBe("");
    });

    it("rejects an invalid filler", () => {
      expect(() => playfairEncrypt("abc", KEY, "XY")).toThrow();
      expect(() => playfairEncrypt("abc", KEY, "1")).toThrow();
      expect(() => playfairEncrypt("abc", KEY, "J")).toThrow();
    });
  });
});
