import { describe, it, expect } from "vitest";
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

const grid = [
  ["a", "b", "c"],
  ["d", "e", "f"],
];

describe("matrix utilities", () => {
  it("rotates 90, 180, and 270 degrees", () => {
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
    expect(
      rotateMatrix90(rotateMatrix90(rotateMatrix90(rotateMatrix90(grid)))),
    ).toEqual(grid);
  });

  it("transposes and mirrors", () => {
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

  it("does not mutate the input", () => {
    const copy = grid.map((row) => [...row]);
    rotateMatrix90(grid);
    rotateMatrix180(grid);
    transposeMatrix(grid);
    mirrorMatrixH(grid);
    mirrorMatrixV(grid);
    expect(grid).toEqual(copy);
  });

  it("parses and formats multiline text", () => {
    const text = "ab\ncd";
    const parsed = parseMatrix(text);
    expect(parsed).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
    expect(formatMatrix(parsed)).toBe(text);
    expect(formatMatrix(parseMatrix("ab\ncd\n"))).toBe(text);
    expect(parseMatrix("")).toEqual([]);
    expect(formatMatrix([])).toBe("");
  });

  it("handles empty matrices", () => {
    expect(rotateMatrix90([])).toEqual([]);
    expect(rotateMatrix270([])).toEqual([]);
    expect(transposeMatrix([])).toEqual([]);
  });
});
