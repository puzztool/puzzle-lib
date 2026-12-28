/**
 * Compact, dependency-free URL serialization & deserialization for Sudoku
 * puzzles. Uses compact schema + lightweight LZ77 byte compression + Base64URL
 * encoding so full variant puzzles fit cleanly in a single ?puzzle=... URL
 * parameter.
 */

import {
  decodeUtf8,
  encodeUtf8,
  fromBase64Url,
  lzCompress,
  lzDecompress,
  toBase64Url,
} from "../internal/index.js";
import { createEmptyPuzzle, maxSandwichSum } from "./model.js";
import type { GridSize, SudokuPuzzle } from "./types.js";

// Bound untrusted URL payloads to prevent memory exhaustion / LZ77 expansion bombs.
const MAX_PUZZLE_PARAM_LENGTH = 8192;
const MAX_DECOMPRESSED_BYTES = 32768;
const MAX_METADATA_LENGTH = 120;

function parseAsciiDigit(ch: string): number {
  const code = ch.charCodeAt(0);
  return code >= 48 && code <= 57 ? code - 48 : -1;
}

function encodeEdgeMap<T extends string>(map: Record<string, T>): string {
  const parts: string[] = [];
  for (const [key, mark] of Object.entries(map)) {
    const [dir, coords] = key.split(":");
    const [row, col] = coords.split(",");
    parts.push(`${mark}${dir}${row}${col}`);
  }
  return parts.join("");
}

function decodeEdgeMap<T extends string>(
  str: string,
  allowedTypes: readonly T[],
  size: GridSize,
): Record<string, T> {
  const map: Record<string, T> = {};
  if (!str) return map;
  for (let i = 0; i + 3 < str.length; i += 4) {
    const type = str[i] as T;
    const dir = str[i + 1];
    // Parse strictly as ASCII '0'..'9' because Number(' ') === 0 in JS.
    const row = parseAsciiDigit(str[i + 2]);
    const col = parseAsciiDigit(str[i + 3]);
    if (!allowedTypes.includes(type)) continue;
    if (dir !== "h" && dir !== "v") continue;
    if (row < 0 || col < 0) continue;
    if (dir === "h" && row < size && col < size - 1) {
      map[`h:${row},${col}`] = type;
    } else if (dir === "v" && row < size - 1 && col < size) {
      map[`v:${row},${col}`] = type;
    }
  }
  return map;
}

function decodeValidCellIndices(raw: unknown[], cellCount: number): number[] {
  const seen = new Set<number>();
  const cells: number[] = [];
  for (const item of raw) {
    const idx = Number(item);
    if (
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < cellCount &&
      !seen.has(idx)
    ) {
      seen.add(idx);
      cells.push(idx);
    }
  }
  return cells;
}

function decodeLineList(raw: unknown, cellCount: number): number[][] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((arr): arr is unknown[] => Array.isArray(arr) && arr.length >= 2)
    .map((arr) =>
      arr
        .map(Number)
        .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < cellCount),
    )
    .filter((arr) => arr.length >= 2);
}

/** Compact JSON wire schema using 1–2 letter keys to keep shared URLs short. */
interface CompactPuzzle {
  s: GridSize; // size (6 or 9)
  t?: string; // title
  a?: string; // author
  g?: string; // givens (flat digit string, '0' = empty)
  k?: number; // antiKnight (1 = enabled)
  ak?: number; // antiKing (1 = enabled)
  nc?: number; // nonConsecutive (1 = enabled)
  km?: number; // kropkiMode (1 = full, 2 = empty partial)
  xm?: number; // xvMode (1 = full, 2 = empty partial)
  th?: number[][]; // thermos (cell index paths)
  cg?: number[][]; // cages ([sum or -1, ...cells])
  ar?: number[][]; // arrows ([circle, ...shaft])
  qd?: number[][]; // quadruples ([row, col, ...digits])
  pl?: number[][]; // palindromes (cell index paths)
  ap?: number[][]; // parityLines (alternating parity)
  sp?: number[][]; // sameParityLines (same-parity)
  gw?: number[][]; // germanWhispers
  rb?: number[][]; // renbans
  md?: number[][]; // modularLines
  rs?: number[][]; // regionSumLines
  tl?: number[][]; // tenLines
  kr?: string; // kropki edges (packed 4-char entries)
  xv?: string; // xv edges (packed 4-char entries)
  sr?: Array<[number, number]>; // sandwichRows ([row, sum])
  sc?: Array<[number, number]>; // sandwichCols ([col, sum])
}

export function encodePuzzleToParam(puzzle: SudokuPuzzle): string {
  const compact: CompactPuzzle = { s: puzzle.size };
  if (puzzle.title) compact.t = puzzle.title.slice(0, MAX_METADATA_LENGTH);
  if (puzzle.author) compact.a = puzzle.author.slice(0, MAX_METADATA_LENGTH);
  if (puzzle.givens.some((v) => v > 0)) {
    compact.g = puzzle.givens.join("");
  }
  if (puzzle.antiKnight) compact.k = 1;
  if (puzzle.antiKing) compact.ak = 1;
  if (puzzle.nonConsecutive) compact.nc = 1;

  const kropkiStr =
    puzzle.kropkiMode !== "none" ? encodeEdgeMap(puzzle.kropki) : "";
  if (kropkiStr) compact.kr = kropkiStr;
  if (puzzle.kropkiMode === "full") {
    compact.km = 1;
  } else if (puzzle.kropkiMode === "partial" && !kropkiStr) {
    // Only emit km=2 when partial mode has no dots; otherwise presence of kr
    // implies partial mode without spending extra URL characters.
    compact.km = 2;
  }

  const xvStr = puzzle.xvMode !== "none" ? encodeEdgeMap(puzzle.xv) : "";
  if (xvStr) compact.xv = xvStr;
  if (puzzle.xvMode === "full") {
    compact.xm = 1;
  } else if (puzzle.xvMode === "partial" && !xvStr) {
    compact.xm = 2;
  }

  if (puzzle.thermos.length > 0) compact.th = puzzle.thermos;
  if (puzzle.cages.length > 0) {
    compact.cg = puzzle.cages.map((cage) => [
      cage.sum === null ? -1 : cage.sum,
      ...cage.cells,
    ]);
  }
  if (puzzle.arrows.length > 0) {
    compact.ar = puzzle.arrows.map((arrow) => [arrow.circle, ...arrow.shaft]);
  }
  if (puzzle.quadruples.length > 0) {
    compact.qd = puzzle.quadruples.map((quad) => [
      quad.row,
      quad.col,
      ...quad.digits,
    ]);
  }
  if (puzzle.palindromes.length > 0) compact.pl = puzzle.palindromes;
  if (puzzle.parityLines.length > 0) compact.ap = puzzle.parityLines;
  if (puzzle.sameParityLines.length > 0) compact.sp = puzzle.sameParityLines;
  if (puzzle.germanWhispers.length > 0) compact.gw = puzzle.germanWhispers;
  if (puzzle.renbans.length > 0) compact.rb = puzzle.renbans;
  if (puzzle.modularLines.length > 0) compact.md = puzzle.modularLines;
  if (puzzle.regionSumLines.length > 0) compact.rs = puzzle.regionSumLines;
  if (puzzle.tenLines.length > 0) compact.tl = puzzle.tenLines;

  const sandwichRows: Array<[number, number]> = [];
  puzzle.sandwichRows.forEach((val, idx) => {
    if (val !== null && val !== undefined) sandwichRows.push([idx, val]);
  });
  if (sandwichRows.length > 0) compact.sr = sandwichRows;

  const sandwichCols: Array<[number, number]> = [];
  puzzle.sandwichCols.forEach((val, idx) => {
    if (val !== null && val !== undefined) sandwichCols.push([idx, val]);
  });
  if (sandwichCols.length > 0) compact.sc = sandwichCols;

  const rawBytes = encodeUtf8(JSON.stringify(compact));
  const compBytes = lzCompress(rawBytes);

  // Prefix '1c' = format v1 compressed, '1r' = format v1 raw; skip compression
  // on tiny payloads where LZ77 control bytes make the output longer.
  if (compBytes.length < rawBytes.length) {
    return "1c" + toBase64Url(compBytes);
  }
  return "1r" + toBase64Url(rawBytes);
}

export function decodePuzzleFromParam(param: string): SudokuPuzzle {
  if (
    !param ||
    typeof param !== "string" ||
    param.length < 3 ||
    param.length > MAX_PUZZLE_PARAM_LENGTH
  ) {
    throw new Error("Invalid puzzle parameter");
  }
  const version = param[0];
  const mode = param[1];
  if (version !== "1" || (mode !== "c" && mode !== "r")) {
    throw new Error("Unsupported puzzle URL format");
  }
  const rawEncoded = fromBase64Url(param.slice(2));
  const bytes =
    mode === "c"
      ? lzDecompress(rawEncoded, MAX_DECOMPRESSED_BYTES)
      : rawEncoded;
  const parsed: unknown = JSON.parse(decodeUtf8(bytes));
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid puzzle payload");
  }
  const data = parsed as Record<string, unknown>;

  const size: GridSize = data.s === 6 ? 6 : 9;
  const cellCount = size * size;
  const maxSandwich = maxSandwichSum(size);
  const puzzle = createEmptyPuzzle(size);

  if (typeof data.t === "string") {
    puzzle.title = data.t.slice(0, MAX_METADATA_LENGTH);
  }
  if (typeof data.a === "string") {
    puzzle.author = data.a.slice(0, MAX_METADATA_LENGTH);
  }
  if (typeof data.g === "string" && data.g.length === cellCount) {
    for (let i = 0; i < cellCount; i++) {
      const digit = parseAsciiDigit(data.g[i]);
      if (digit >= 1 && digit <= size) puzzle.givens[i] = digit;
    }
  }
  puzzle.antiKnight = !!data.k;
  puzzle.antiKing = !!data.ak;
  puzzle.nonConsecutive = !!data.nc;

  puzzle.thermos = decodeLineList(data.th, cellCount);
  puzzle.palindromes = decodeLineList(data.pl, cellCount);
  puzzle.parityLines = decodeLineList(data.ap, cellCount);
  puzzle.sameParityLines = decodeLineList(data.sp, cellCount);
  puzzle.germanWhispers = decodeLineList(data.gw, cellCount);
  puzzle.renbans = decodeLineList(data.rb, cellCount);
  puzzle.modularLines = decodeLineList(data.md, cellCount);
  puzzle.regionSumLines = decodeLineList(data.rs, cellCount);
  puzzle.tenLines = decodeLineList(data.tl, cellCount);

  if (Array.isArray(data.cg)) {
    puzzle.cages = data.cg
      .filter((arr): arr is unknown[] => Array.isArray(arr) && arr.length >= 2)
      .flatMap((arr) => {
        const rawSum = Number(arr[0]);
        if (!Number.isInteger(rawSum) || (rawSum < 0 && rawSum !== -1)) {
          return [];
        }
        const cells = decodeValidCellIndices(arr.slice(1), cellCount);
        if (cells.length === 0) return [];
        return [{ cells, sum: rawSum === -1 ? null : rawSum }];
      });
  }
  if (Array.isArray(data.ar)) {
    puzzle.arrows = data.ar
      .filter((arr): arr is unknown[] => Array.isArray(arr) && arr.length >= 2)
      .flatMap((arr) => {
        const circle = Number(arr[0]);
        if (!Number.isInteger(circle) || circle < 0 || circle >= cellCount) {
          return [];
        }
        const shaft = decodeValidCellIndices(arr.slice(1), cellCount).filter(
          (idx) => idx !== circle,
        );
        if (shaft.length === 0) return [];
        return [{ circle, shaft }];
      });
  }
  if (Array.isArray(data.qd)) {
    puzzle.quadruples = data.qd
      .filter((arr): arr is unknown[] => Array.isArray(arr) && arr.length >= 3)
      .flatMap((arr) => {
        const row = Number(arr[0]);
        const col = Number(arr[1]);
        if (
          !Number.isInteger(row) ||
          !Number.isInteger(col) ||
          row < 0 ||
          row >= size - 1 ||
          col < 0 ||
          col >= size - 1
        ) {
          return [];
        }
        const digits = arr
          .slice(2)
          .map(Number)
          .filter((d) => Number.isInteger(d) && d >= 1 && d <= size)
          .slice(0, 4);
        if (digits.length === 0) return [];
        return [{ row, col, digits }];
      });
  }
  if (typeof data.kr === "string") {
    puzzle.kropki = decodeEdgeMap(data.kr, ["W", "B"] as const, size);
  }
  if (typeof data.xv === "string") {
    puzzle.xv = decodeEdgeMap(data.xv, ["X", "V"] as const, size);
  }
  puzzle.kropkiMode =
    data.km === 1
      ? "full"
      : data.km === 2 || Object.keys(puzzle.kropki).length > 0
        ? "partial"
        : "none";
  puzzle.xvMode =
    data.xm === 1
      ? "full"
      : data.xm === 2 || Object.keys(puzzle.xv).length > 0
        ? "partial"
        : "none";

  if (Array.isArray(data.sr)) {
    for (const pair of data.sr) {
      if (Array.isArray(pair) && pair.length === 2) {
        const idx = Number(pair[0]);
        const val = Number(pair[1]);
        if (
          Number.isInteger(idx) &&
          idx >= 0 &&
          idx < size &&
          Number.isInteger(val) &&
          val >= 0 &&
          val <= maxSandwich
        ) {
          puzzle.sandwichRows[idx] = val;
        }
      }
    }
  }
  if (Array.isArray(data.sc)) {
    for (const pair of data.sc) {
      if (Array.isArray(pair) && pair.length === 2) {
        const idx = Number(pair[0]);
        const val = Number(pair[1]);
        if (
          Number.isInteger(idx) &&
          idx >= 0 &&
          idx < size &&
          Number.isInteger(val) &&
          val >= 0 &&
          val <= maxSandwich
        ) {
          puzzle.sandwichCols[idx] = val;
        }
      }
    }
  }
  return puzzle;
}
