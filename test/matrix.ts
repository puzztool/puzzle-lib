import { describe, expect, it } from "vitest";
import {
  formatMatrix,
  mirrorMatrixH,
  mirrorMatrixV,
  parseMatrix,
  rotateMatrix90,
  rotateMatrix180,
  rotateMatrix270,
  transposeMatrix,
} from "../src/matrix/index.js";

describe("matrix transforms", () => {
  const grid = [
    ["a", "b", "c"],
    ["d", "e", "f"],
  ];

  it("rotates a non-square matrix clockwise", () => {
    expect(rotateMatrix90(grid)).toEqual([
      ["d", "a"],
      ["e", "b"],
      ["f", "c"],
    ]);
    expect(rotateMatrix180(grid)).toEqual([
      ["f", "e", "d"],
      ["c", "b", "a"],
    ]);
    expect(rotateMatrix270(grid)).toEqual([
      ["c", "f"],
      ["b", "e"],
      ["a", "d"],
    ]);
  });

  it("transposes and mirrors the matrix", () => {
    expect(transposeMatrix(grid)).toEqual([
      ["a", "d"],
      ["b", "e"],
      ["c", "f"],
    ]);
    expect(mirrorMatrixH(grid)).toEqual([
      ["c", "b", "a"],
      ["f", "e", "d"],
    ]);
    expect(mirrorMatrixV(grid)).toEqual([
      ["d", "e", "f"],
      ["a", "b", "c"],
    ]);
  });

  it("handles square, single-row, and single-column matrices", () => {
    expect(formatMatrix(rotateMatrix90(parseMatrix("ABC\nDEF\nGHI")))).toBe(
      "GDA\nHEB\nIFC",
    );
    expect(formatMatrix(rotateMatrix90(parseMatrix("abc")))).toBe("a\nb\nc");
    expect(formatMatrix(rotateMatrix90(parseMatrix("a\nb\nc")))).toBe("cba");
  });

  it("returns to the input after four clockwise rotations", () => {
    let result = grid;
    for (let i = 0; i < 4; i++) result = rotateMatrix90(result);
    expect(result).toEqual(grid);
    expect(result).not.toBe(grid);
  });

  it("preserves cells over all small rectangular dimensions", () => {
    for (let rows = 1; rows <= 5; rows++) {
      for (let columns = 1; columns <= 5; columns++) {
        const original = Array.from({ length: rows }, (_, y) =>
          Array.from({ length: columns }, (_, x) => `${y},${x}`),
        );
        const clockwise = rotateMatrix90(original);
        expect(clockwise).toHaveLength(columns);
        expect(clockwise.every((row) => row.length === rows)).toBe(true);
        expect(rotateMatrix270(clockwise)).toEqual(original);
        expect(rotateMatrix180(rotateMatrix180(original))).toEqual(original);
        expect(transposeMatrix(transposeMatrix(original))).toEqual(original);
      }
    }
  });

  it("handles zero-width rows without inventing cells", () => {
    expect(transposeMatrix([[], []])).toEqual([]);
    expect(rotateMatrix90([[], []])).toEqual([]);
    expect(rotateMatrix180([[], []])).toEqual([[], []]);
    expect(rotateMatrix270([[], []])).toEqual([]);
  });

  const transforms = [
    rotateMatrix90,
    rotateMatrix180,
    rotateMatrix270,
    transposeMatrix,
    mirrorMatrixH,
    mirrorMatrixV,
  ];

  it.each(transforms)("handles empty input with %s", (transform) => {
    expect(transform([])).toEqual([]);
  });

  it.each(transforms)("rejects ragged input with %s", (transform) => {
    expect(() => transform([["a", "b"], ["c"]])).toThrow(RangeError);
  });

  it.each(transforms)("does not mutate or reuse rows with %s", (transform) => {
    const frozen = Object.freeze([
      Object.freeze(["a", "b"]),
      Object.freeze(["c", "d"]),
    ]);
    const transformed = transform(frozen);
    transformed[0][0] = "changed";
    expect(frozen).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });
});

describe("matrix text helpers", () => {
  it("round-trips text, retaining spaces and using Unicode code points", () => {
    const input = "a  \n😀bc";
    expect(parseMatrix(input)).toEqual([
      ["a", " ", " "],
      ["😀", "b", "c"],
    ]);
    expect(formatMatrix(parseMatrix(input))).toBe(input);
  });

  it("normalizes line endings and preserves blank lines", () => {
    expect(parseMatrix("ab\r\n\r\ncd\r")).toEqual([
      ["a", "b"],
      [],
      ["c", "d"],
      [],
    ]);
  });

  it("represents empty text as an empty grid", () => {
    expect(parseMatrix("")).toEqual([]);
    expect(formatMatrix([])).toBe("");
  });
});
