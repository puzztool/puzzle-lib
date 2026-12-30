import { describe, it, expect } from "vitest";
import {
  countNgrams,
  ENGLISH_LETTER_FREQ,
  logProbToPercent,
  ngramFrequencies,
  scoreNextLetter,
  scoreText,
} from "../src/ngrams/index.js";

describe("scoreNextLetter", () => {
  it("scores common letter higher with no context", () => {
    expect(scoreNextLetter("", "e")).toBeGreaterThan(scoreNextLetter("", "z"));
  });

  it("scores common bigram higher with one char context", () => {
    expect(scoreNextLetter("t", "h")).toBeGreaterThan(
      scoreNextLetter("q", "z"),
    );
  });

  it("scores common trigram higher with two char context", () => {
    expect(scoreNextLetter("th", "e")).toBeGreaterThan(
      scoreNextLetter("qz", "x"),
    );
  });

  it("handles uppercase input", () => {
    expect(scoreNextLetter("", "E")).toBe(scoreNextLetter("", "e"));
  });
});

describe("scoreText", () => {
  it("returns 0 for empty string", () => {
    expect(scoreText("")).toBe(0);
  });

  it("English text scores higher than gibberish", () => {
    expect(scoreText("an example sentence")).toBeGreaterThan(
      scoreText("mqwhfhuioo iosjioj"),
    );
  });

  it("common words score higher than random letters", () => {
    expect(scoreText("hello world")).toBeGreaterThan(scoreText("xqzjkvbnm"));
  });

  it("handles mixed case", () => {
    expect(scoreText("Hello")).toBe(scoreText("hello"));
  });

  it("skips non-letter characters", () => {
    expect(scoreText("hello")).toBe(scoreText('h.e" l!l?o'));
  });

  it("returns 0 for string with no letters", () => {
    expect(scoreText("123 !@#")).toBe(0);
  });
});

describe("frequency analysis", () => {
  it("counts unigrams ignoring case and non-letters", () => {
    expect(Object.fromEntries(countNgrams("A-b a!", 1))).toEqual({
      a: 2,
      b: 1,
    });
  });

  it("counts overlapping bigrams and trigrams", () => {
    expect(Object.fromEntries(countNgrams("aaa", 2))).toEqual({ aa: 2 });
    expect(Object.fromEntries(countNgrams("abcde", 3))).toEqual({
      abc: 1,
      bcd: 1,
      cde: 1,
    });
  });

  it("returns an empty map when text is shorter than n", () => {
    expect(countNgrams("a", 2).size).toBe(0);
    expect(countNgrams("", 1).size).toBe(0);
  });

  it("rejects invalid n", () => {
    expect(() => countNgrams("abc", 0)).toThrow();
    expect(() => countNgrams("abc", 1.5)).toThrow();
  });

  it("computes percentages that sum to 100", () => {
    const freqs = ngramFrequencies("aab", 1);
    expect(freqs.get("a")).toBeCloseTo((2 / 3) * 100);
    expect(freqs.get("b")).toBeCloseTo((1 / 3) * 100);
    expect([...freqs.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(ngramFrequencies("", 1).size).toBe(0);
  });

  it("converts log probabilities and exposes English frequencies", () => {
    expect(logProbToPercent(0)).toBe(100);
    expect(logProbToPercent(-1)).toBeCloseTo(10);
    expect(ENGLISH_LETTER_FREQ.e).toBeGreaterThan(ENGLISH_LETTER_FREQ.z);
    expect(ENGLISH_LETTER_FREQ.e).toBeLessThan(100);
  });
});
