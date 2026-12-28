import { describe, it, expect } from "vitest";
import {
  allOrthogonalEdges,
  boxIndexOf,
  cellName,
  clonePuzzle,
  cloneSolveState,
  countBits,
  createEmptyPuzzle,
  createEmptySolveState,
  decodePuzzleFromParam,
  edgeKey,
  encodePuzzleToParam,
  findConflicts,
  getActiveVariantTags,
  getBoxDims,
  getEffectiveBoard,
  getNextMove,
  getUnits,
  getVisiblePeers,
  hasConflicts,
  idxOf,
  isKropkiActive,
  isPuzzleSolved,
  isXvActive,
  maskToDigits,
  maxSandwichSum,
  parseEdgeKey,
  quadrupleCells,
  rcOf,
  satisfiesKropki,
  satisfiesXV,
  solveProvable,
  splitLineIntoRegionSegments,
} from "../src/sudoku/index.js";
import type { GridSize, SudokuPuzzle } from "../src/sudoku/index.js";
import { toBase64Url } from "../src/internal/index.js";

function parseGrid(str: string, size: GridSize): number[] {
  const clean = str.replace(/[^0-9.]/g, "");
  const out = new Array<number>(size * size).fill(0);
  for (let i = 0; i < Math.min(clean.length, size * size); i++) {
    const ch = clean[i];
    out[i] = ch === "." ? 0 : Number(ch);
  }
  return out;
}

function encodeRawJsonParam(payload: unknown): string {
  const json = JSON.stringify(payload);
  const bytes = Uint8Array.from(json, (ch) => ch.charCodeAt(0));
  return "1r" + toBase64Url(bytes);
}

const VALID_6X6_SOLUTION = [
  1, 2, 3, 4, 5, 6, 4, 5, 6, 1, 2, 3, 2, 3, 1, 6, 4, 5, 5, 6, 4, 3, 1, 2, 3, 1,
  2, 5, 6, 4, 6, 4, 5, 2, 3, 1,
];

function makeClassicSample(): SudokuPuzzle {
  const classic = createEmptyPuzzle(9);
  classic.title = "Classic Starter";
  classic.author = "Sudoku Studio";
  classic.givens = parseGrid(
    "53..7...." +
      "6..195..." +
      ".98....6." +
      "8...6...3" +
      "4..8.3..1" +
      "7...2...6" +
      ".6....28." +
      "...419..5" +
      "....8..79",
    9,
  );
  return classic;
}

function makeMiniThermoKropkiSample(): SudokuPuzzle {
  const puzzle = createEmptyPuzzle(6);
  puzzle.title = "6×6 Thermo & Kropki";
  puzzle.author = "Sudoku Studio";
  puzzle.givens = parseGrid(
    "......" + "....2." + "..1..." + ".....2" + "3....." + ".4....",
    6,
  );
  puzzle.thermos = [
    [
      idxOf(0, 0, 6),
      idxOf(0, 1, 6),
      idxOf(0, 2, 6),
      idxOf(0, 3, 6),
      idxOf(0, 4, 6),
      idxOf(0, 5, 6),
    ],
    [idxOf(1, 3, 6), idxOf(1, 4, 6), idxOf(1, 5, 6)],
    [idxOf(4, 1, 6), idxOf(4, 2, 6), idxOf(4, 3, 6), idxOf(4, 4, 6)],
  ];
  puzzle.kropkiMode = "partial";
  puzzle.kropki = {
    "h:2,0": "W",
    "h:2,4": "W",
    "v:2,1": "B",
    "h:3,0": "W",
    "h:3,4": "B",
    "v:4,0": "B",
    "v:4,4": "B",
    "h:5,1": "W",
    "h:5,3": "W",
  };
  return puzzle;
}

function makeVariantShowcaseSample(): SudokuPuzzle {
  const puzzle = createEmptyPuzzle(9);
  puzzle.title = "Grand Variant Medley";
  puzzle.author = "Sudoku Studio";
  puzzle.antiKnight = true;
  puzzle.givens = parseGrid(
    "1..4..7.." +
      ".5..8...." +
      "..9...4.6" +
      "...5.7..." +
      "5...9...4" +
      "...2.4..." +
      "3.5...9.." +
      "....1..4." +
      "..2..5..8",
    9,
  );
  puzzle.thermos = [
    [idxOf(0, 0, 9), idxOf(0, 1, 9), idxOf(0, 2, 9)],
    [idxOf(2, 3, 9), idxOf(2, 4, 9), idxOf(2, 5, 9), idxOf(2, 6, 9)],
    [idxOf(8, 1, 9), idxOf(8, 2, 9), idxOf(8, 3, 9), idxOf(8, 4, 9)],
  ];
  puzzle.cages = [
    { cells: [idxOf(1, 0, 9), idxOf(1, 1, 9), idxOf(2, 0, 9)], sum: 16 },
    { cells: [idxOf(3, 7, 9), idxOf(3, 8, 9), idxOf(4, 8, 9)], sum: 14 },
    {
      cells: [idxOf(6, 6, 9), idxOf(6, 7, 9), idxOf(7, 7, 9), idxOf(7, 8, 9)],
      sum: 19,
    },
  ];
  puzzle.arrows = [
    { circle: idxOf(1, 4, 9), shaft: [idxOf(1, 3, 9), idxOf(2, 3, 9)] },
    { circle: idxOf(4, 4, 9), shaft: [idxOf(3, 3, 9), idxOf(3, 2, 9)] },
    { circle: idxOf(7, 1, 9), shaft: [idxOf(6, 1, 9), idxOf(6, 0, 9)] },
  ];
  puzzle.sandwichRows[0] = 35;
  puzzle.sandwichRows[1] = 0;
  puzzle.sandwichCols[2] = 11;
  puzzle.sandwichCols[5] = 10;
  puzzle.kropkiMode = "partial";
  puzzle.kropki = {
    "h:0,6": "W",
    "h:7,4": "B",
    "h:3,6": "W",
    "h:2,7": "W",
  };
  puzzle.xvMode = "partial";
  puzzle.xv = {
    "h:3,7": "X",
    "h:4,6": "V",
    "h:5,3": "V",
    "h:6,6": "X",
  };
  return puzzle;
}

function makeFullXV6Sample(): SudokuPuzzle {
  const puzzle = createEmptyPuzzle(6);
  puzzle.title = "6×6 Full XV";
  puzzle.author = "Sudoku Studio";
  puzzle.xvMode = "full";
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const valA = VALID_6X6_SOLUTION[idxOf(row, col, 6)];
      if (col + 1 < 6) {
        const valB = VALID_6X6_SOLUTION[idxOf(row, col + 1, 6)];
        if (valA + valB === 10) puzzle.xv[`h:${row},${col}`] = "X";
        else if (valA + valB === 5) puzzle.xv[`h:${row},${col}`] = "V";
      }
      if (row + 1 < 6) {
        const valB = VALID_6X6_SOLUTION[idxOf(row + 1, col, 6)];
        if (valA + valB === 10) puzzle.xv[`v:${row},${col}`] = "X";
        else if (valA + valB === 5) puzzle.xv[`v:${row},${col}`] = "V";
      }
    }
  }
  puzzle.givens = parseGrid(
    "1....." + ".....3" + "..1..." + "...3.." + "3....." + "....3.",
    6,
  );
  return puzzle;
}

function makeMiracleSample(): SudokuPuzzle {
  const puzzle = createEmptyPuzzle(9);
  puzzle.title = "Miracle Sudoku";
  puzzle.author = "Sudoku Studio";
  puzzle.antiKnight = true;
  puzzle.antiKing = true;
  puzzle.nonConsecutive = true;
  puzzle.givens = parseGrid(
    "1........" +
      "....2...." +
      "........3" +
      "...8....." +
      "........." +
      ".....4..." +
      "......6.." +
      "........." +
      "..5......",
    9,
  );
  return puzzle;
}

function makeLinesMedleySample(): SudokuPuzzle {
  const puzzle = createEmptyPuzzle(9);
  puzzle.title = "Colored Lines & Quadruples";
  puzzle.author = "Sudoku Studio";
  puzzle.givens = parseGrid(
    "5.......2" +
      "..2....4." +
      "....4.5.." +
      "8...6...." +
      "4..8....." +
      "..3..4..." +
      "....3...4" +
      "2.7..9..5" +
      "3..2..1.9",
    9,
  );
  puzzle.palindromes = [
    [
      idxOf(0, 0, 9),
      idxOf(1, 1, 9),
      idxOf(2, 2, 9),
      idxOf(3, 3, 9),
      idxOf(4, 4, 9),
    ],
  ];
  puzzle.germanWhispers = [
    [idxOf(3, 7, 9), idxOf(4, 7, 9), idxOf(4, 8, 9), idxOf(5, 8, 9)],
  ];
  puzzle.modularLines = [
    [
      idxOf(0, 4, 9),
      idxOf(0, 5, 9),
      idxOf(0, 6, 9),
      idxOf(0, 7, 9),
      idxOf(0, 8, 9),
    ],
  ];
  puzzle.regionSumLines = [
    [idxOf(5, 3, 9), idxOf(6, 3, 9), idxOf(6, 4, 9), idxOf(7, 4, 9)],
  ];
  puzzle.renbans = [
    [idxOf(5, 0, 9), idxOf(6, 0, 9), idxOf(6, 1, 9), idxOf(7, 1, 9)],
  ];
  puzzle.parityLines = [
    [
      idxOf(1, 0, 9),
      idxOf(2, 0, 9),
      idxOf(3, 0, 9),
      idxOf(3, 1, 9),
      idxOf(4, 1, 9),
    ],
  ];
  puzzle.tenLines = [
    [idxOf(0, 2, 9), idxOf(0, 3, 9), idxOf(1, 3, 9), idxOf(1, 4, 9)],
  ];
  puzzle.quadruples = [
    { row: 1, col: 6, digits: [3, 4, 5, 6] },
    { row: 6, col: 3, digits: [1, 3, 4, 5] },
  ];
  return puzzle;
}

function makeAmbiguousDemoSample(): SudokuPuzzle {
  const puzzle = createEmptyPuzzle(6);
  puzzle.title = "Ambiguity Test (Provable Only)";
  puzzle.author = "Sudoku Studio";
  puzzle.givens = parseGrid(
    "..3.56" + ".56.23" + "23.5.4" + "5.423." + "31.64." + "645.12",
    6,
  );
  return puzzle;
}

describe("sudoku model helpers", () => {
  it("computes grid geometry, box indices, cell names, and sandwich bounds", () => {
    expect(getBoxDims(6)).toEqual({ boxRows: 2, boxCols: 3 });
    expect(getBoxDims(9)).toEqual({ boxRows: 3, boxCols: 3 });
    expect(maxSandwichSum(6)).toBe(14);
    expect(maxSandwichSum(9)).toBe(35);

    expect(idxOf(2, 4, 9)).toBe(22);
    expect(rcOf(22, 9)).toEqual({ row: 2, col: 4 });
    expect(cellName(22, 9)).toBe("R3C5");

    expect(boxIndexOf(0, 0, 6)).toBe(0);
    expect(boxIndexOf(1, 3, 6)).toBe(1);
    expect(boxIndexOf(2, 2, 6)).toBe(2);
    expect(boxIndexOf(5, 5, 6)).toBe(5);
    expect(boxIndexOf(4, 7, 9)).toBe(5);

    expect(quadrupleCells(1, 2, 6)).toEqual([8, 9, 14, 15]);
    expect(
      splitLineIntoRegionSegments(
        [idxOf(0, 2, 9), idxOf(0, 3, 9), idxOf(0, 4, 9), idxOf(0, 2, 9)],
        9,
      ),
    ).toEqual([[2], [3, 4], [2]]);
  });

  it("builds, parses, enumerates, and validates orthogonal edge keys", () => {
    expect(edgeKey(0, 2, 0, 1)).toBe("h:0,1");
    expect(edgeKey(2, 3, 1, 3)).toBe("v:1,3");
    expect(edgeKey(0, 0, 1, 1)).toBeNull();
    expect(edgeKey(0, 0, 0, 2)).toBeNull();

    expect(parseEdgeKey("h:0,1", 6)).toEqual({
      key: "h:0,1",
      dir: "h",
      row: 0,
      col: 1,
      cellA: 1,
      cellB: 2,
    });
    expect(parseEdgeKey("v:1,3", 6)).toEqual({
      key: "v:1,3",
      dir: "v",
      row: 1,
      col: 3,
      cellA: 9,
      cellB: 15,
    });

    expect(() => parseEdgeKey("invalid", 9)).toThrow();
    expect(() => parseEdgeKey("d:0,0", 9)).toThrow();
    expect(() => parseEdgeKey("h:0", 9)).toThrow();
    expect(() => parseEdgeKey("h:-1,0", 9)).toThrow();
    expect(() => parseEdgeKey("h:1.5,0", 9)).toThrow();
    expect(() => parseEdgeKey("h:0,5", 6)).toThrow();
    expect(() => parseEdgeKey("h:6,0", 6)).toThrow();
    expect(() => parseEdgeKey("v:5,0", 6)).toThrow();
    expect(() => parseEdgeKey("v:0,6", 6)).toThrow();
    expect(parseEdgeKey("h:5,4", 6)).toEqual({
      key: "h:5,4",
      dir: "h",
      row: 5,
      col: 4,
      cellA: 34,
      cellB: 35,
    });
    expect(parseEdgeKey("v:4,5", 6)).toEqual({
      key: "v:4,5",
      dir: "v",
      row: 4,
      col: 5,
      cellA: 29,
      cellB: 35,
    });

    expect(allOrthogonalEdges(6)).toHaveLength(60);
    expect(allOrthogonalEdges(9)).toHaveLength(144);
  });

  it("creates and deep-clones puzzles and solve states and merges boards", () => {
    const state = createEmptySolveState(6);
    expect(state.values).toHaveLength(36);
    state.values[0] = 3;
    state.values[1] = 4;
    state.centerMarks[2] = 0b101;
    const clonedState = cloneSolveState(state);
    clonedState.values[0] = 6;
    expect(state.values[0]).toBe(3);

    const puzzle = createEmptyPuzzle(6);
    puzzle.givens[0] = 1;
    puzzle.cages.push({ cells: [0, 1], sum: 5 });
    const clonedPuzzle = clonePuzzle(puzzle);
    clonedPuzzle.cages[0].cells.push(2);
    expect(puzzle.cages[0].cells).toEqual([0, 1]);

    // Givens take precedence over user values in solveState.
    const board = getEffectiveBoard(puzzle, state);
    expect(board[0]).toBe(1);
    expect(board[1]).toBe(4);
    expect(board[2]).toBe(0);
    expect(getEffectiveBoard(puzzle, null)[1]).toBe(0);
  });

  it("computes units and visible peers with variant options", () => {
    const units6 = getUnits(6);
    expect(units6.rows).toHaveLength(6);
    expect(units6.cols).toHaveLength(6);
    expect(units6.boxes).toHaveLength(6);
    expect(units6.boxes[0]).toEqual([0, 1, 2, 6, 7, 8]);

    const puzzle = createEmptyPuzzle(9);
    puzzle.antiKnight = true;
    puzzle.antiKing = true;
    puzzle.cages.push({ cells: [idxOf(4, 4, 9), idxOf(0, 8, 9)], sum: null });
    puzzle.renbans.push([idxOf(4, 4, 9), idxOf(8, 0, 9)]);

    const center = idxOf(4, 4, 9);
    const stdPeers = getVisiblePeers(puzzle, center, {
      includeKnight: false,
      includeKing: false,
      includeCages: false,
      includeRenbans: false,
    });
    expect(stdPeers.size).toBe(20);
    expect(stdPeers.has(idxOf(2, 3, 9))).toBe(false);

    const allPeers = getVisiblePeers(puzzle, center, {
      includeKnight: true,
      includeKing: true,
      includeCages: true,
      includeRenbans: true,
    });
    expect(allPeers.has(idxOf(2, 3, 9))).toBe(true); // knight
    expect(allPeers.has(idxOf(3, 3, 9))).toBe(true); // diagonal king (already in box)
    expect(allPeers.has(idxOf(0, 8, 9))).toBe(true); // cage
    expect(allPeers.has(idxOf(8, 0, 9))).toBe(true); // renban
  });

  it("evaluates Kropki, XV, bitmask, and active-flag helpers", () => {
    expect(satisfiesKropki(3, 4, "W", false)).toBe(true);
    expect(satisfiesKropki(3, 5, "W", false)).toBe(false);
    expect(satisfiesKropki(2, 4, "B", false)).toBe(true);
    expect(satisfiesKropki(2, 3, "B", false)).toBe(false);
    expect(satisfiesKropki(1, 2, null, false)).toBe(true);
    expect(satisfiesKropki(1, 2, null, true)).toBe(false);
    expect(satisfiesKropki(2, 4, null, true)).toBe(false);
    expect(satisfiesKropki(2, 5, null, true)).toBe(true);

    expect(satisfiesXV(4, 6, "X", false)).toBe(true);
    expect(satisfiesXV(4, 5, "X", false)).toBe(false);
    expect(satisfiesXV(2, 3, "V", false)).toBe(true);
    expect(satisfiesXV(2, 4, "V", false)).toBe(false);
    expect(satisfiesXV(4, 6, null, false)).toBe(true);
    expect(satisfiesXV(4, 6, null, true)).toBe(false);
    expect(satisfiesXV(2, 3, null, true)).toBe(false);
    expect(satisfiesXV(2, 6, null, true)).toBe(true);

    expect(maskToDigits(0b10101, 6)).toEqual([1, 3, 5]);
    expect(countBits(0b10101)).toBe(3);
    expect(countBits(0)).toBe(0);

    const puzzle = createEmptyPuzzle(6);
    expect(isKropkiActive(puzzle)).toBe(false);
    expect(isXvActive(puzzle)).toBe(false);
    puzzle.kropkiMode = "partial";
    expect(isKropkiActive(puzzle)).toBe(false);
    puzzle.kropki["h:0,0"] = "W";
    expect(isKropkiActive(puzzle)).toBe(true);
    puzzle.xvMode = "full";
    expect(isXvActive(puzzle)).toBe(true);
  });
});

describe("sudoku codec", () => {
  it("roundtrips all classic and variant fields with Unicode metadata", () => {
    const puzzle = clonePuzzle(makeVariantShowcaseSample());
    puzzle.antiKing = true;
    puzzle.nonConsecutive = true;
    puzzle.kropkiMode = "full";
    puzzle.xvMode = "full";
    puzzle.quadruples = [{ row: 1, col: 2, digits: [1, 2, 2, 5] }];
    puzzle.palindromes = [[0, 10, 20]];
    puzzle.parityLines = [[1, 2, 3]];
    puzzle.sameParityLines = [
      [4, 5, 6],
      [7, 8],
    ];
    puzzle.germanWhispers = [[9, 10, 11]];
    puzzle.renbans = [[18, 19, 20]];
    puzzle.modularLines = [[27, 28, 29, 30]];
    puzzle.regionSumLines = [[36, 37, 38, 39]];
    puzzle.tenLines = [[45, 46, 47, 48]];
    puzzle.title = "Café Variant — №1";
    puzzle.author = "Zoë Ω";

    const param = encodePuzzleToParam(puzzle);
    expect(param.startsWith("1c")).toBe(true);
    expect(param.length).toBeLessThan(700);
    const decoded = decodePuzzleFromParam(param);
    expect(decoded).toEqual(puzzle);

    // Trailing '=' padding should also decode cleanly.
    expect(decodePuzzleFromParam(param + "==")).toEqual(puzzle);
  });

  it("uses uncompressed 1r format for tiny puzzles and handles LZ77 RLE overlap", () => {
    const empty6 = createEmptyPuzzle(6);
    const rawParam = encodePuzzleToParam(empty6);
    expect(rawParam.startsWith("1r")).toBe(true);
    expect(decodePuzzleFromParam(rawParam)).toEqual(empty6);

    // Repeated characters exercise overlapping LZ77 back-references (dist < len).
    const rlePuzzle = createEmptyPuzzle(6);
    rlePuzzle.title = "A".repeat(40);
    rlePuzzle.author = "B".repeat(150);
    const compParam = encodePuzzleToParam(rlePuzzle);
    expect(compParam.startsWith("1c")).toBe(true);
    const decoded = decodePuzzleFromParam(compParam);
    expect(decoded.title).toBe("A".repeat(40));
    expect(decoded.author).toBe("B".repeat(120)); // capped at 120 chars
  });

  it("roundtrips Kropki and XV none, empty partial, partial, and full modes", () => {
    const empty = createEmptyPuzzle(6);
    expect(empty.kropkiMode).toBe("none");
    expect(empty.xvMode).toBe("none");
    const decodedEmpty = decodePuzzleFromParam(encodePuzzleToParam(empty));
    expect(decodedEmpty.kropkiMode).toBe("none");
    expect(decodedEmpty.xvMode).toBe("none");

    // Empty partial modes should preserve 'partial' across roundtrip.
    const emptyPartial = createEmptyPuzzle(6);
    emptyPartial.kropkiMode = "partial";
    emptyPartial.xvMode = "partial";
    const decodedEmptyPartial = decodePuzzleFromParam(
      encodePuzzleToParam(emptyPartial),
    );
    expect(decodedEmptyPartial.kropkiMode).toBe("partial");
    expect(decodedEmptyPartial.xvMode).toBe("partial");

    const partial = createEmptyPuzzle(6);
    partial.kropkiMode = "partial";
    partial.kropki["h:0,0"] = "W";
    partial.xvMode = "partial";
    partial.xv["v:0,0"] = "V";
    const decodedPartial = decodePuzzleFromParam(encodePuzzleToParam(partial));
    expect(decodedPartial.kropkiMode).toBe("partial");
    expect(decodedPartial.xvMode).toBe("partial");

    const disabled = clonePuzzle(partial);
    disabled.kropkiMode = "none";
    disabled.xvMode = "none";
    disabled.givens[idxOf(0, 0, 6)] = 1;
    disabled.givens[idxOf(0, 1, 6)] = 5;
    disabled.givens[idxOf(1, 0, 6)] = 6;
    expect(findConflicts(disabled, disabled.givens).conflictEdges.size).toBe(0);
    const tags = getActiveVariantTags(disabled);
    expect(tags.some((t) => t.includes("Kropki") || t.includes("XV"))).toBe(
      false,
    );
    const decodedDisabled = decodePuzzleFromParam(
      encodePuzzleToParam(disabled),
    );
    expect(Object.keys(decodedDisabled.kropki).length).toBe(0);
    expect(Object.keys(decodedDisabled.xv).length).toBe(0);
  });

  it("rejects malformed URL parameters and corrupt compressed streams", () => {
    expect(() => decodePuzzleFromParam("")).toThrow();
    expect(() => decodePuzzleFromParam("ab")).toThrow();
    expect(() => decodePuzzleFromParam("2cAAAA")).toThrow();
    expect(() => decodePuzzleFromParam("1xAAAA")).toThrow();
    expect(() => decodePuzzleFromParam("1rA")).toThrow(); // length % 4 === 1
    expect(() => decodePuzzleFromParam("1r$$$!")).toThrow();
    expect(() => decodePuzzleFromParam("1r\u00ff\u00ff")).toThrow();
    expect(() => decodePuzzleFromParam("1cAAAA")).toThrow();
    // Truncated LZ77 back-reference (flags=1, only 1 byte follows)
    expect(() => decodePuzzleFromParam("1cAQA")).toThrow();
    // Invalid LZ77 back-reference (dist=0)
    expect(() => decodePuzzleFromParam("1cAQAA")).toThrow();
    // Non-object JSON payload
    expect(() => decodePuzzleFromParam(encodeRawJsonParam(null))).toThrow();
    expect(() => decodePuzzleFromParam(encodeRawJsonParam(42))).toThrow();
  });

  it("rejects oversized parameters and LZ77 expansion bombs", () => {
    const oversized = "1r" + "A".repeat(8193);
    expect(() => decodePuzzleFromParam(oversized)).toThrow(
      /Invalid puzzle parameter/,
    );

    // 1 literal byte followed by repeated 18-byte back-references (dist=1, len=18)
    // expands ~9x per byte, exceeding the 32 KB decompressed ceiling from <4 KB input.
    const bombBytes: number[] = [0xfe, 0x41]; // flag 0 = literal 'A', flags 1..7 = 7 back-refs
    for (let i = 0; i < 7; i++) {
      bombBytes.push(0x0f, 0x01); // dist=1, len=18
    }
    for (let group = 0; group < 260; group++) {
      bombBytes.push(0xff); // 8 back-refs = 144 bytes per 17 input bytes
      for (let i = 0; i < 8; i++) {
        bombBytes.push(0x0f, 0x01);
      }
    }
    const param = "1c" + toBase64Url(new Uint8Array(bombBytes));
    expect(param.length).toBeLessThan(8192);
    expect(() => decodePuzzleFromParam(param)).toThrow(
      /Decompressed data exceeds size limit/,
    );

    // Oversized title/author metadata is capped before encoding so generated
    // share links stay within the decompressed size limit and decode cleanly.
    const longMeta = createEmptyPuzzle(6);
    longMeta.title = "A".repeat(32768);
    longMeta.author = "B".repeat(32768);
    const encodedLongMeta = encodePuzzleToParam(longMeta);
    const decodedLongMeta = decodePuzzleFromParam(encodedLongMeta);
    expect(decodedLongMeta.title).toBe("A".repeat(120));
    expect(decodedLongMeta.author).toBe("B".repeat(120));
  });

  it("sanitizes invalid numeric and whitespace fields in JSON payloads", () => {
    const param = encodeRawJsonParam({
      s: 6,
      kr: "Wh  Wh00", // whitespace must not parse as 0,0
      cg: [
        ["bad", 0, 1], // NaN sum -> dropped
        [10.5, 0, 1], // float sum -> dropped
        [-2, 0, 1], // negative sum != -1 -> dropped
        [5, 0, 0, 1.5, 1, 99], // deduped & non-int/oob filtered -> [0, 1]
      ],
      ar: [
        [1.5, 2], // float circle -> dropped
        [0, 0, 1, 1, 2.5], // circle removed from shaft, deduped -> shaft [1]
      ],
      qd: [
        [0.5, 0, 1], // float row -> dropped
        [5, 0, 1], // oob row for 6x6 -> dropped
        [0, 0, 1, 7, 2.5], // valid digits only -> [1]
      ],
      sr: [
        [0, 14],
        [1, 15], // > maxSandwichSum(6) -> dropped
        [2, 3.5], // float -> dropped
        [1.5, 5], // float row -> dropped
      ],
      sc: [
        [0, 0],
        [0, -1], // negative -> dropped
      ],
    });
    const decoded = decodePuzzleFromParam(param);
    expect(decoded.kropki).toEqual({ "h:0,0": "W" });
    expect(decoded.cages).toEqual([{ cells: [0, 1], sum: 5 }]);
    expect(decoded.arrows).toEqual([{ circle: 0, shaft: [1] }]);
    expect(decoded.quadruples).toEqual([{ row: 0, col: 0, digits: [1] }]);
    expect(decoded.sandwichRows[0]).toBe(14);
    expect(decoded.sandwichRows[1]).toBeNull();
    expect(decoded.sandwichRows[2]).toBeNull();
    expect(decoded.sandwichCols[0]).toBe(0);
  });
});

describe("sudoku conflict detection", () => {
  it("catches standard row, column, box duplicates and out-of-range digits", () => {
    const rowDup = createEmptyPuzzle(6);
    rowDup.givens[idxOf(0, 0, 6)] = 2;
    rowDup.givens[idxOf(0, 4, 6)] = 2;
    expect(findConflicts(rowDup, rowDup.givens).conflictCells.size).toBe(2);

    const colDup = createEmptyPuzzle(6);
    colDup.givens[idxOf(0, 1, 6)] = 3;
    colDup.givens[idxOf(5, 1, 6)] = 3;
    expect(findConflicts(colDup, colDup.givens).conflictCells.size).toBe(2);

    const boxDup = createEmptyPuzzle(6);
    boxDup.givens[idxOf(0, 0, 6)] = 4;
    boxDup.givens[idxOf(1, 2, 6)] = 4;
    expect(findConflicts(boxDup, boxDup.givens).conflictCells.size).toBe(2);

    const outOfRange = createEmptyPuzzle(6);
    const badBoard = VALID_6X6_SOLUTION.map((v) => (v === 6 ? 7 : v));
    const report = findConflicts(outOfRange, badBoard);
    expect(hasConflicts(report)).toBe(true);
    expect(report.conflictCells.size).toBe(6);
    expect(isPuzzleSolved(outOfRange, badBoard)).toBe(false);
    expect(isPuzzleSolved(outOfRange, outOfRange.givens)).toBe(false);
    expect(isPuzzleSolved(outOfRange, VALID_6X6_SOLUTION)).toBe(true);
  });

  it("catches Anti-Knight, Anti-King, and Nonconsecutive violations", () => {
    const knightPuzzle = createEmptyPuzzle(6);
    knightPuzzle.antiKnight = true;
    knightPuzzle.givens[idxOf(0, 0, 6)] = 3;
    knightPuzzle.givens[idxOf(1, 2, 6)] = 3;
    expect(
      findConflicts(knightPuzzle, knightPuzzle.givens).conflictCells.size,
    ).toBe(2);

    const kingPuzzle = createEmptyPuzzle(6);
    kingPuzzle.antiKing = true;
    kingPuzzle.givens[idxOf(1, 2, 6)] = 5;
    kingPuzzle.givens[idxOf(2, 3, 6)] = 5;
    expect(
      findConflicts(kingPuzzle, kingPuzzle.givens).conflictCells.size,
    ).toBe(2);

    const nonConsec = createEmptyPuzzle(6);
    nonConsec.nonConsecutive = true;
    nonConsec.givens[idxOf(0, 0, 6)] = 3;
    nonConsec.givens[idxOf(0, 1, 6)] = 4;
    expect(
      findConflicts(nonConsec, nonConsec.givens).conflictEdges.has("h:0,0"),
    ).toBe(true);
  });

  it("catches Thermometer, Killer Cage, and Arrow violations", () => {
    const thermoBound = createEmptyPuzzle(6);
    thermoBound.thermos.push([0, 1, 2]);
    thermoBound.givens[0] = 5; // max allowed at bulb of len-3 on 6x6 is 4
    expect(
      findConflicts(thermoBound, thermoBound.givens).conflictCells.has(0),
    ).toBe(true);

    const thermoOrder = createEmptyPuzzle(6);
    thermoOrder.thermos.push([0, 1, 2]);
    thermoOrder.givens[0] = 3;
    thermoOrder.givens[2] = 4; // needs gap >= 2
    expect(
      findConflicts(thermoOrder, thermoOrder.givens).conflictCells.size,
    ).toBe(2);

    const thermoTooLong = createEmptyPuzzle(6);
    thermoTooLong.thermos.push([0, 1, 2, 3, 4, 5, 6]);
    expect(
      findConflicts(thermoTooLong, thermoTooLong.givens).conflictCells.size,
    ).toBe(7);

    const cageWrongSum = createEmptyPuzzle(6);
    cageWrongSum.cages.push({ cells: [0, 1], sum: 10 });
    cageWrongSum.givens[0] = 2;
    cageWrongSum.givens[1] = 3;
    expect(
      findConflicts(cageWrongSum, cageWrongSum.givens).conflictCells.size,
    ).toBe(2);

    const cageUnreachable = createEmptyPuzzle(6);
    cageUnreachable.cages.push({ cells: [0, 1], sum: 11 });
    cageUnreachable.givens[0] = 2; // max add is 6 -> max total 8 < 11
    expect(
      findConflicts(cageUnreachable, cageUnreachable.givens).conflictCells.size,
    ).toBe(2);

    const cageDup = createEmptyPuzzle(6);
    cageDup.cages.push({ cells: [idxOf(0, 0, 6), idxOf(2, 2, 6)], sum: null });
    cageDup.givens[idxOf(0, 0, 6)] = 4;
    cageDup.givens[idxOf(2, 2, 6)] = 4;
    expect(findConflicts(cageDup, cageDup.givens).conflictCells.size).toBe(2);

    const arrowWrong = createEmptyPuzzle(9);
    arrowWrong.arrows.push({ circle: 0, shaft: [1, 2] });
    arrowWrong.givens[0] = 7;
    arrowWrong.givens[1] = 2;
    arrowWrong.givens[2] = 3;
    expect(
      findConflicts(arrowWrong, arrowWrong.givens).conflictCells.size,
    ).toBe(3);

    const arrowPartialOverflow = createEmptyPuzzle(9);
    arrowPartialOverflow.arrows.push({ circle: 0, shaft: [1, 2, 3] });
    arrowPartialOverflow.givens[1] = 5;
    arrowPartialOverflow.givens[2] = 4; // empty cell adds >= 1 -> min sum 10 > 9
    expect(
      findConflicts(arrowPartialOverflow, arrowPartialOverflow.givens)
        .conflictCells.size,
    ).toBe(4);
  });

  it("catches Quadruple, line variant, Kropki/XV, and Sandwich violations", () => {
    const quadImpossible = createEmptyPuzzle(9);
    quadImpossible.quadruples.push({ row: 0, col: 0, digits: [1, 2, 3, 4] });
    quadImpossible.givens[idxOf(0, 0, 9)] = 5;
    expect(
      findConflicts(quadImpossible, quadImpossible.givens).conflictQuads.has(
        "0,0",
      ),
    ).toBe(true);

    const quadDupInBox = createEmptyPuzzle(9);
    quadDupInBox.quadruples.push({ row: 0, col: 0, digits: [2, 2] });
    expect(
      findConflicts(quadDupInBox, quadDupInBox.givens).conflictQuads.has("0,0"),
    ).toBe(true);

    const palindrome = createEmptyPuzzle(6);
    palindrome.palindromes.push([
      idxOf(0, 0, 6),
      idxOf(1, 1, 6),
      idxOf(2, 2, 6),
    ]);
    palindrome.givens[idxOf(0, 0, 6)] = 2;
    palindrome.givens[idxOf(2, 2, 6)] = 5;
    expect(
      findConflicts(palindrome, palindrome.givens).conflictCells.size,
    ).toBe(2);

    const parity = createEmptyPuzzle(6);
    parity.parityLines.push([idxOf(0, 0, 6), idxOf(0, 1, 6), idxOf(0, 2, 6)]);
    parity.givens[idxOf(0, 0, 6)] = 1;
    parity.givens[idxOf(0, 2, 6)] = 4;
    expect(findConflicts(parity, parity.givens).conflictCells.size).toBe(2);

    const sameParity = createEmptyPuzzle(6);
    sameParity.sameParityLines.push([
      idxOf(0, 0, 6),
      idxOf(0, 1, 6),
      idxOf(0, 2, 6),
    ]);
    expect(getActiveVariantTags(sameParity)).toContain("Parity");
    sameParity.givens[idxOf(0, 0, 6)] = 1;
    sameParity.givens[idxOf(0, 2, 6)] = 4;
    const spConflict = findConflicts(sameParity, sameParity.givens);
    expect(spConflict.conflictCells.size).toBe(2);
    expect(spConflict.messages.some((m) => m.includes("Parity violated"))).toBe(
      true,
    );

    const twoSameParity = createEmptyPuzzle(6);
    twoSameParity.sameParityLines.push(
      [idxOf(0, 0, 6), idxOf(0, 1, 6)],
      [idxOf(1, 0, 6), idxOf(1, 1, 6)],
    );
    twoSameParity.givens[idxOf(0, 0, 6)] = 1;
    twoSameParity.givens[idxOf(0, 1, 6)] = 3;
    twoSameParity.givens[idxOf(1, 0, 6)] = 2;
    twoSameParity.givens[idxOf(1, 1, 6)] = 4;
    expect(
      findConflicts(twoSameParity, twoSameParity.givens).conflictCells.size,
    ).toBe(0);

    const whispers = createEmptyPuzzle(9);
    whispers.germanWhispers.push([idxOf(0, 0, 9), idxOf(0, 1, 9)]);
    whispers.givens[idxOf(0, 0, 9)] = 4;
    whispers.givens[idxOf(0, 1, 9)] = 8;
    expect(findConflicts(whispers, whispers.givens).conflictCells.size).toBe(2);

    const whispersFive = createEmptyPuzzle(9);
    whispersFive.germanWhispers.push([idxOf(0, 0, 9), idxOf(0, 1, 9)]);
    whispersFive.givens[idxOf(0, 0, 9)] = 5;
    expect(
      findConflicts(whispersFive, whispersFive.givens).conflictCells.has(
        idxOf(0, 0, 9),
      ),
    ).toBe(true);

    const renbanSpan = createEmptyPuzzle(9);
    renbanSpan.renbans.push([idxOf(0, 0, 9), idxOf(0, 1, 9), idxOf(0, 2, 9)]);
    renbanSpan.givens[idxOf(0, 0, 9)] = 2;
    renbanSpan.givens[idxOf(0, 2, 9)] = 6;
    expect(
      findConflicts(renbanSpan, renbanSpan.givens).conflictCells.size,
    ).toBe(2);

    const renbanDup = createEmptyPuzzle(9);
    renbanDup.renbans.push([idxOf(0, 0, 9), idxOf(1, 1, 9), idxOf(2, 2, 9)]);
    renbanDup.givens[idxOf(0, 0, 9)] = 3;
    renbanDup.givens[idxOf(2, 2, 9)] = 3;
    expect(findConflicts(renbanDup, renbanDup.givens).conflictCells.size).toBe(
      2,
    );

    const modular = createEmptyPuzzle(9);
    modular.modularLines.push([idxOf(0, 0, 9), idxOf(0, 1, 9), idxOf(0, 2, 9)]);
    modular.givens[idxOf(0, 0, 9)] = 1;
    modular.givens[idxOf(0, 1, 9)] = 4;
    expect(findConflicts(modular, modular.givens).conflictCells.size).toBe(2);

    // Repeated-cell modular lines must be checked in linear time.
    const repeatedModular = createEmptyPuzzle(9);
    repeatedModular.modularLines.push(new Array<number>(15000).fill(0));
    repeatedModular.givens[0] = 1;
    const modStart = Date.now();
    const repeatedModConflicts = findConflicts(
      repeatedModular,
      repeatedModular.givens,
    );
    expect(Date.now() - modStart).toBeLessThan(200);
    expect(repeatedModConflicts.conflictCells.has(0)).toBe(true);

    // Repeated cells in a region-sum segment contribute multiple times as one variable.
    const repeatedRegion = createEmptyPuzzle(6);
    repeatedRegion.regionSumLines.push([0, 1, 0, 3]);
    expect(isPuzzleSolved(repeatedRegion, VALID_6X6_SOLUTION)).toBe(true);
    const partialRepeatedRegion = VALID_6X6_SOLUTION.slice();
    partialRepeatedRegion[0] = 0;
    const repeatedRegionSolve = solveProvable(
      repeatedRegion,
      partialRepeatedRegion,
    );
    expect(repeatedRegionSolve.status).toBe("ok");
    expect(repeatedRegionSolve.solvedCells).toContainEqual({
      idx: 0,
      digit: 1,
    });
    // An unfilled repeated cell [0, 0] can sum to 2 (1 + 1), so segment sum 2 is feasible.
    const repeatedEmptyRegion = createEmptyPuzzle(6);
    repeatedEmptyRegion.regionSumLines.push([0, 0, 3]);
    repeatedEmptyRegion.givens[3] = 2;
    expect(
      hasConflicts(
        findConflicts(repeatedEmptyRegion, repeatedEmptyRegion.givens),
      ),
    ).toBe(false);
    const repeatedEmptyHint = getNextMove(
      repeatedEmptyRegion,
      repeatedEmptyRegion.givens.slice(),
    );
    expect(repeatedEmptyHint.type).toBe("move");
    expect(repeatedEmptyHint.targetCell).toBe(0);
    expect(repeatedEmptyHint.digit).toBe(1);

    const regionSum = createEmptyPuzzle(9);
    regionSum.regionSumLines.push([
      idxOf(0, 2, 9),
      idxOf(0, 3, 9),
      idxOf(0, 4, 9),
    ]);
    regionSum.givens[idxOf(0, 2, 9)] = 2;
    expect(findConflicts(regionSum, regionSum.givens).conflictCells.size).toBe(
      3,
    );

    const tenLine = createEmptyPuzzle(9);
    tenLine.tenLines.push([idxOf(0, 0, 9), idxOf(0, 1, 9), idxOf(0, 2, 9)]);
    tenLine.givens[idxOf(0, 0, 9)] = 8;
    tenLine.givens[idxOf(0, 1, 9)] = 4;
    expect(findConflicts(tenLine, tenLine.givens).conflictCells.size).toBe(3);

    const partialKropki = createEmptyPuzzle(6);
    partialKropki.kropkiMode = "partial";
    partialKropki.kropki["h:0,0"] = "B";
    partialKropki.givens[idxOf(0, 0, 6)] = 2;
    partialKropki.givens[idxOf(0, 1, 6)] = 5;
    expect(
      findConflicts(partialKropki, partialKropki.givens).conflictEdges.has(
        "h:0,0",
      ),
    ).toBe(true);

    const fullXv = createEmptyPuzzle(6);
    fullXv.xvMode = "full";
    fullXv.givens[idxOf(0, 0, 6)] = 2;
    fullXv.givens[idxOf(0, 1, 6)] = 3;
    expect(
      findConflicts(fullXv, fullXv.givens).conflictEdges.has("h:0,0"),
    ).toBe(true);

    const sandwichWrong = createEmptyPuzzle(6);
    sandwichWrong.sandwichRows[0] = 10;
    sandwichWrong.givens[idxOf(0, 0, 6)] = 1;
    sandwichWrong.givens[idxOf(0, 1, 6)] = 2;
    sandwichWrong.givens[idxOf(0, 2, 6)] = 6;
    expect(
      findConflicts(
        sandwichWrong,
        sandwichWrong.givens,
      ).conflictSandwichRows.has(0),
    ).toBe(true);

    const sandwichZeroBlocked = createEmptyPuzzle(6);
    sandwichZeroBlocked.sandwichCols[0] = 0;
    sandwichZeroBlocked.givens[idxOf(0, 0, 6)] = 2;
    sandwichZeroBlocked.givens[idxOf(1, 0, 6)] = 1;
    sandwichZeroBlocked.givens[idxOf(2, 0, 6)] = 3;
    expect(
      findConflicts(
        sandwichZeroBlocked,
        sandwichZeroBlocked.givens,
      ).conflictSandwichCols.has(0),
    ).toBe(true);

    const sandwichOutOfRange = createEmptyPuzzle(6);
    sandwichOutOfRange.sandwichRows[0] = 20;
    expect(
      findConflicts(
        sandwichOutOfRange,
        sandwichOutOfRange.givens,
      ).conflictSandwichRows.has(0),
    ).toBe(true);
  });
});

describe("sudoku solver (solveProvable)", () => {
  it.each([
    ["Classic 9x9", makeClassicSample],
    ["6x6 Thermo + Partial Kropki", makeMiniThermoKropkiSample],
    ["9x9 Grand Variant Medley", makeVariantShowcaseSample],
    ["6x6 Full XV", makeFullXV6Sample],
    ["9x9 Miracle Sudoku", makeMiracleSample],
    ["9x9 Colored Lines & Quadruples", makeLinesMedleySample],
  ])("%s solves uniquely", (_name, makeSample) => {
    const puzzle = makeSample();
    const res = solveProvable(puzzle, puzzle.givens.slice());
    expect(res.status).toBe("ok");
    expect(res.unique).toBe(true);
    expect(res.ambiguousCount).toBe(0);
    expect(res.uncheckedCount).toBe(0);
    const board = puzzle.givens.slice();
    for (const { idx, digit } of res.solvedCells) board[idx] = digit;
    expect(isPuzzleSolved(puzzle, board)).toBe(true);
  });

  it("fills ONLY provable cells on an ambiguous puzzle and leaves 4 blank", () => {
    const puzzle = makeAmbiguousDemoSample();
    const res = solveProvable(puzzle, puzzle.givens.slice());
    expect(res.status).toBe("ok");
    expect(res.unique).toBe(false);
    expect(res.ambiguousCount).toBe(4);
    expect(res.uncheckedCount).toBe(0);
    expect(res.solvedCells.length).toBe((res.totalEmpty ?? 0) - 4);
    const ambSet = new Set(res.ambiguousCells ?? []);
    for (const mustBeAmb of [
      idxOf(0, 0, 6),
      idxOf(0, 3, 6),
      idxOf(1, 0, 6),
      idxOf(1, 3, 6),
    ]) {
      expect(ambSet.has(mustBeAmb)).toBe(true);
    }
    const board = puzzle.givens.slice();
    for (const { idx, digit } of res.solvedCells) board[idx] = digit;
    const hint = getNextMove(puzzle, board);
    expect(hint.type).toBe("ambiguous");
  });

  it("differentiates Full vs Partial Kropki on ambiguous vs unique boards", () => {
    const puzzle = createEmptyPuzzle(6);
    const grid = [
      0, 2, 3, 0, 5, 6, 0, 5, 6, 0, 2, 3, 2, 3, 1, 5, 6, 4, 5, 6, 4, 2, 3, 1, 3,
      1, 2, 6, 4, 5, 6, 4, 5, 3, 1, 2,
    ];
    puzzle.givens = grid.slice();
    expect(solveProvable(puzzle, puzzle.givens.slice()).ambiguousCount).toBe(4);

    const targetSol = grid.slice();
    targetSol[idxOf(0, 0, 6)] = 4;
    targetSol[idxOf(0, 3, 6)] = 1;
    targetSol[idxOf(1, 0, 6)] = 1;
    targetSol[idxOf(1, 3, 6)] = 4;
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 6; col++) {
        const valA = targetSol[idxOf(row, col, 6)];
        if (col + 1 < 6) {
          const valB = targetSol[idxOf(row, col + 1, 6)];
          if (valA === 2 * valB || valB === 2 * valA) {
            puzzle.kropki[`h:${row},${col}`] = "B";
          } else if (Math.abs(valA - valB) === 1) {
            puzzle.kropki[`h:${row},${col}`] = "W";
          }
        }
        if (row + 1 < 6) {
          const valB = targetSol[idxOf(row + 1, col, 6)];
          if (valA === 2 * valB || valB === 2 * valA) {
            puzzle.kropki[`v:${row},${col}`] = "B";
          } else if (Math.abs(valA - valB) === 1) {
            puzzle.kropki[`v:${row},${col}`] = "W";
          }
        }
      }
    }
    puzzle.kropkiMode = "full";
    const fullRes = solveProvable(puzzle, puzzle.givens.slice());
    expect(fullRes.status).toBe("ok");
    expect(fullRes.unique).toBe(true);

    const altBoard = targetSol.slice();
    altBoard[idxOf(0, 0, 6)] = 1;
    altBoard[idxOf(0, 3, 6)] = 4;
    altBoard[idxOf(1, 0, 6)] = 4;
    altBoard[idxOf(1, 3, 6)] = 1;
    expect(findConflicts(puzzle, altBoard).conflictEdges.size).toBeGreaterThan(
      0,
    );
  });

  it("reports conflict, already_solved, unsolvable, and timedOut statuses", () => {
    const conflictPuzzle = createEmptyPuzzle(6);
    conflictPuzzle.givens[0] = 1;
    conflictPuzzle.givens[1] = 1;
    expect(solveProvable(conflictPuzzle, conflictPuzzle.givens).status).toBe(
      "conflict",
    );

    const solvedPuzzle = createEmptyPuzzle(6);
    solvedPuzzle.givens = VALID_6X6_SOLUTION.slice();
    const solvedRes = solveProvable(solvedPuzzle, solvedPuzzle.givens);
    expect(solvedRes.status).toBe("already_solved");
    expect(solvedRes.unique).toBe(true);

    // No immediate conflicts, but cell (0,0) has 0 candidates (sees 1..6).
    const unsolvablePuzzle = createEmptyPuzzle(6);
    unsolvablePuzzle.givens[idxOf(0, 1, 6)] = 1;
    unsolvablePuzzle.givens[idxOf(0, 2, 6)] = 2;
    unsolvablePuzzle.givens[idxOf(1, 0, 6)] = 3;
    unsolvablePuzzle.givens[idxOf(1, 1, 6)] = 4;
    unsolvablePuzzle.givens[idxOf(2, 0, 6)] = 5;
    unsolvablePuzzle.givens[idxOf(3, 0, 6)] = 6;
    expect(
      solveProvable(unsolvablePuzzle, unsolvablePuzzle.givens).status,
    ).toBe("unsolvable");

    // Time budget of 0ms on an empty 9x9 grid triggers timeout with
    // uncheckedCells separated from ambiguousCells.
    const empty9 = createEmptyPuzzle(9);
    const timeoutRes = solveProvable(empty9, empty9.givens, {
      totalTimeMs: -1,
    });
    expect(timeoutRes.status).toBe("ok");
    expect(timeoutRes.timedOut).toBe(true);
    expect(timeoutRes.unique).toBe(false);
    expect(timeoutRes.ambiguousCount).toBe(0);
    expect(timeoutRes.uncheckedCount).toBe(81);
  });

  it("handles large-cage (len > 7) and long region-sum segment (len > 6) fallbacks", () => {
    // 8-cell cage in Row 1 summing to 40 leaves R1C9 = 5, and with 7 cells
    // filled forces the 8th cell via sum-bounds fallback.
    const largeCage = createEmptyPuzzle(9);
    largeCage.cages.push({
      cells: [0, 1, 2, 3, 4, 5, 6, 7],
      sum: 40,
    });
    largeCage.givens[0] = 1;
    largeCage.givens[1] = 2;
    largeCage.givens[2] = 3;
    largeCage.givens[3] = 4;
    largeCage.givens[4] = 6;
    largeCage.givens[5] = 7;
    largeCage.givens[6] = 8;
    const cageHint = getNextMove(largeCage, largeCage.givens.slice());
    expect(cageHint.type).toBe("move");
    expect(cageHint.targetCell).toBe(7);
    expect(cageHint.digit).toBe(9);

    // 7-cell box-1 segment + 1-cell box-2 segment with box-1 cells summing to
    // 29..36 and 6 filled -> forces the 7th cell via sum-bounds fallback.
    const longRegion = createEmptyPuzzle(9);
    const seg1 = [
      idxOf(0, 0, 9),
      idxOf(0, 1, 9),
      idxOf(0, 2, 9),
      idxOf(1, 0, 9),
      idxOf(1, 1, 9),
      idxOf(1, 2, 9),
      idxOf(2, 0, 9),
    ];
    const seg2 = [
      idxOf(3, 3, 9),
      idxOf(3, 4, 9),
      idxOf(3, 5, 9),
      idxOf(4, 3, 9),
      idxOf(4, 4, 9),
      idxOf(4, 5, 9),
    ];
    longRegion.regionSumLines.push([...seg1, ...seg2]);
    // seg1 has 6 filled (1+2+3+4+5+6=21) and seg2 in Box 5 sums to 28 -> seg1[6] = 7.
    longRegion.givens[seg1[0]] = 1;
    longRegion.givens[seg1[1]] = 2;
    longRegion.givens[seg1[2]] = 3;
    longRegion.givens[seg1[3]] = 4;
    longRegion.givens[seg1[4]] = 5;
    longRegion.givens[seg1[5]] = 6;
    // seg2 in box 2: sum = 2+3+4+5+6+8 = 28 -> seg1[6] must be 7
    longRegion.givens[seg2[0]] = 2;
    longRegion.givens[seg2[1]] = 3;
    longRegion.givens[seg2[2]] = 4;
    longRegion.givens[seg2[3]] = 5;
    longRegion.givens[seg2[4]] = 6;
    longRegion.givens[seg2[5]] = 8;
    const regionHint = getNextMove(longRegion, longRegion.givens.slice());
    expect(regionHint.type).toBe("move");
    expect(regionHint.targetCell).toBe(seg1[6]);
    expect(regionHint.digit).toBe(7);
  });
});

describe("sudoku hint engine (getNextMove)", () => {
  it("returns status hints for conflict, solved, and unsolvable boards", () => {
    const conflictPuzzle = createEmptyPuzzle(6);
    conflictPuzzle.givens[0] = 3;
    conflictPuzzle.givens[1] = 3;
    expect(getNextMove(conflictPuzzle, conflictPuzzle.givens).type).toBe(
      "conflict",
    );

    const solvedPuzzle = createEmptyPuzzle(6);
    solvedPuzzle.givens = VALID_6X6_SOLUTION.slice();
    expect(getNextMove(solvedPuzzle, solvedPuzzle.givens).type).toBe("solved");

    const unsolvable = createEmptyPuzzle(6);
    unsolvable.givens[idxOf(0, 1, 6)] = 1;
    unsolvable.givens[idxOf(0, 2, 6)] = 2;
    unsolvable.givens[idxOf(1, 0, 6)] = 3;
    unsolvable.givens[idxOf(1, 1, 6)] = 4;
    unsolvable.givens[idxOf(2, 0, 6)] = 5;
    unsolvable.givens[idxOf(3, 0, 6)] = 6;
    expect(getNextMove(unsolvable, unsolvable.givens).type).toBe("unsolvable");
  });

  it("returns explained logical moves matching the unique solution on all samples", () => {
    const uniqueSamples = [
      makeClassicSample(),
      makeMiniThermoKropkiSample(),
      makeVariantShowcaseSample(),
      makeFullXV6Sample(),
      makeMiracleSample(),
      makeLinesMedleySample(),
    ];
    for (const puzzle of uniqueSamples) {
      const solved = solveProvable(puzzle, puzzle.givens.slice());
      const solutionBoard = puzzle.givens.slice();
      for (const { idx, digit } of solved.solvedCells) {
        solutionBoard[idx] = digit;
      }

      const hint = getNextMove(puzzle, puzzle.givens.slice());
      expect(hint.type).toBe("move");
      expect(hint.targetCell).not.toBeNull();
      expect(hint.digit).toBe(solutionBoard[hint.targetCell!]);
      expect(hint.explanation.length).toBeGreaterThan(15);
    }
  });

  it("explains Naked Singles (standard & variant peers) and Hidden Singles", () => {
    const nakedStd = createEmptyPuzzle(6);
    nakedStd.givens[idxOf(0, 1, 6)] = 1;
    nakedStd.givens[idxOf(0, 2, 6)] = 2;
    nakedStd.givens[idxOf(0, 3, 6)] = 3;
    nakedStd.givens[idxOf(0, 4, 6)] = 4;
    nakedStd.givens[idxOf(0, 5, 6)] = 5;
    const hStd = getNextMove(nakedStd, nakedStd.givens.slice());
    expect(hStd.type).toBe("move");
    expect(hStd.technique).toBe("Naked Single");
    expect(hStd.targetCell).toBe(idxOf(0, 0, 6));
    expect(hStd.digit).toBe(6);

    // Enable both antiKnight and antiKing, but only a knight peer contributes
    // the 8th eliminated digit; explanation should cite knight, not king.
    const nakedVariant = createEmptyPuzzle(9);
    nakedVariant.antiKnight = true;
    nakedVariant.antiKing = true;
    nakedVariant.givens[idxOf(0, 0, 9)] = 1;
    nakedVariant.givens[idxOf(0, 1, 9)] = 2;
    nakedVariant.givens[idxOf(0, 2, 9)] = 3;
    nakedVariant.givens[idxOf(0, 4, 9)] = 4;
    nakedVariant.givens[idxOf(0, 5, 9)] = 5;
    nakedVariant.givens[idxOf(0, 6, 9)] = 6;
    nakedVariant.givens[idxOf(0, 7, 9)] = 7;
    nakedVariant.givens[idxOf(1, 1, 9)] = 8; // knight move from R1C4
    const hVar = getNextMove(nakedVariant, nakedVariant.givens.slice());
    expect(hVar.type).toBe("move");
    expect(hVar.technique).toBe("Naked Single (Variant Peers)");
    expect(hVar.targetCell).toBe(idxOf(0, 3, 9));
    expect(hVar.digit).toBe(9);
    expect(hVar.explanation).toContain("knight's-move");
    expect(hVar.explanation).not.toContain("king's-move");

    // Hidden single for 6 in Box 1 at R1C1.
    const hidden = createEmptyPuzzle(6);
    hidden.givens[idxOf(1, 3, 6)] = 6; // blocks row 2 (Box 2)
    hidden.givens[idxOf(2, 1, 6)] = 6; // blocks col 2 (Box 3)
    hidden.givens[idxOf(4, 2, 6)] = 6; // blocks col 3 (Box 5)
    const hHid = getNextMove(hidden, hidden.givens.slice());
    expect(hHid.type).toBe("move");
    expect(hHid.technique).toBe("Hidden Single (Row 1)");
    expect(hHid.targetCell).toBe(idxOf(0, 0, 6));
    expect(hHid.digit).toBe(6);
  });

  it("deduces direct moves for edge, thermo, cage, arrow, and sandwich propagators", () => {
    // Black Kropki dot: 6 -> 3
    const blackKropki = createEmptyPuzzle(6);
    blackKropki.kropkiMode = "partial";
    blackKropki.kropki["h:0,0"] = "B";
    blackKropki.givens[idxOf(0, 0, 6)] = 6;
    const hBlack = getNextMove(blackKropki, blackKropki.givens.slice());
    expect(hBlack.technique).toBe("Black Kropki Dot");
    expect(hBlack.targetCell).toBe(idxOf(0, 1, 6));
    expect(hBlack.digit).toBe(3);

    // White Kropki dot: 1 -> 2
    const whiteKropki = createEmptyPuzzle(6);
    whiteKropki.kropkiMode = "partial";
    whiteKropki.kropki["h:0,0"] = "W";
    whiteKropki.givens[idxOf(0, 0, 6)] = 1;
    const hWhite = getNextMove(whiteKropki, whiteKropki.givens.slice());
    expect(hWhite.technique).toBe("White Kropki Dot");
    expect(hWhite.targetCell).toBe(idxOf(0, 1, 6));
    expect(hWhite.digit).toBe(2);

    // XV (X = 10): 4 -> 6
    const xvPuzzle = createEmptyPuzzle(6);
    xvPuzzle.xvMode = "partial";
    xvPuzzle.xv["h:0,0"] = "X";
    xvPuzzle.givens[idxOf(0, 0, 6)] = 4;
    const hXv = getNextMove(xvPuzzle, xvPuzzle.givens.slice());
    expect(hXv.technique).toBe("XV Constraint (X = 10)");
    expect(hXv.targetCell).toBe(idxOf(0, 1, 6));
    expect(hXv.digit).toBe(6);

    // Thermometer length 6 on 6x6 forces bulb = 1
    const thermo = createEmptyPuzzle(6);
    thermo.thermos.push([0, 1, 2, 3, 4, 5]);
    const hThermo = getNextMove(thermo, thermo.givens.slice());
    expect(hThermo.technique).toBe("Thermometer Deduction");
    expect(hThermo.targetCell).toBe(0);
    expect(hThermo.digit).toBe(1);

    // Killer Cage: 2 cells summing to 11 on 6x6 with one given 5 -> 6
    const cage = createEmptyPuzzle(6);
    cage.cages.push({ cells: [0, 1], sum: 11 });
    cage.givens[0] = 5;
    const hCage = getNextMove(cage, cage.givens.slice());
    expect(hCage.technique).toBe("Killer Cage (Sum 11)");
    expect(hCage.targetCell).toBe(1);
    expect(hCage.digit).toBe(6);

    // Arrow: circle 6 with shaft [2, empty] -> 4
    const arrow = createEmptyPuzzle(6);
    arrow.arrows.push({ circle: 0, shaft: [1, 2] });
    arrow.givens[0] = 6;
    arrow.givens[1] = 2;
    const hArrow = getNextMove(arrow, arrow.givens.slice());
    expect(hArrow.technique).toBe("Arrow Sum Deduction");
    expect(hArrow.targetCell).toBe(2);
    expect(hArrow.digit).toBe(4);

    // Sandwich: 6x6 row with clue 14 forces 1 and 6 at ends; given 1 at C1 -> 6 at C6
    const sandwich = createEmptyPuzzle(6);
    sandwich.sandwichRows[0] = 14;
    sandwich.givens[idxOf(0, 0, 6)] = 1;
    const hSandwich = getNextMove(sandwich, sandwich.givens.slice());
    expect(hSandwich.technique).toBe("Sandwich Clue (Row 1 = 14)");
    expect(hSandwich.targetCell).toBe(idxOf(0, 5, 6));
    expect(hSandwich.digit).toBe(6);
  });

  it("deduces direct moves for line and quadruple propagators", () => {
    const palindrome = createEmptyPuzzle(6);
    palindrome.palindromes.push([
      idxOf(0, 0, 6),
      idxOf(1, 1, 6),
      idxOf(2, 2, 6),
    ]);
    palindrome.givens[idxOf(0, 0, 6)] = 4;
    const hPal = getNextMove(palindrome, palindrome.givens.slice());
    expect(hPal.targetCell).toBe(idxOf(2, 2, 6));
    expect(hPal.digit).toBe(4);

    const whispers = createEmptyPuzzle(9);
    whispers.germanWhispers.push([idxOf(0, 0, 9), idxOf(0, 1, 9)]);
    whispers.givens[idxOf(0, 0, 9)] = 4;
    const hGw = getNextMove(whispers, whispers.givens.slice());
    expect(hGw.targetCell).toBe(idxOf(0, 1, 9));
    expect(hGw.digit).toBe(9);
    expect(hGw.explanation).toContain("green German Whispers line");

    const renban = createEmptyPuzzle(9);
    renban.renbans.push([idxOf(0, 0, 9), idxOf(0, 1, 9), idxOf(0, 2, 9)]);
    renban.givens[idxOf(0, 0, 9)] = 2;
    renban.givens[idxOf(0, 2, 9)] = 4;
    const hRb = getNextMove(renban, renban.givens.slice());
    expect(hRb.targetCell).toBe(idxOf(0, 1, 9));
    expect(hRb.digit).toBe(3);
    expect(hRb.explanation).toContain("magenta Renban line");

    const modular = createEmptyPuzzle(6);
    modular.modularLines.push([idxOf(0, 0, 6), idxOf(0, 1, 6), idxOf(0, 2, 6)]);
    modular.givens[idxOf(0, 0, 6)] = 1;
    modular.givens[idxOf(0, 1, 6)] = 2;
    modular.givens[idxOf(0, 5, 6)] = 3;
    const hMod = getNextMove(modular, modular.givens.slice());
    expect(hMod.targetCell).toBe(idxOf(0, 2, 6));
    expect(hMod.digit).toBe(6);
    expect(hMod.explanation).toContain("blue modular line");

    const parity = createEmptyPuzzle(6);
    parity.parityLines.push([idxOf(0, 0, 6), idxOf(0, 1, 6)]);
    parity.givens[idxOf(0, 0, 6)] = 1;
    parity.givens[idxOf(0, 3, 6)] = 2;
    parity.givens[idxOf(0, 4, 6)] = 4;
    const hPar = getNextMove(parity, parity.givens.slice());
    expect(hPar.targetCell).toBe(idxOf(0, 1, 6));
    expect(hPar.digit).toBe(6);
    expect(hPar.explanation).toContain("yellow parity line");

    const sameParity = createEmptyPuzzle(6);
    sameParity.sameParityLines.push([idxOf(0, 0, 6), idxOf(0, 1, 6)]);
    sameParity.givens[idxOf(0, 0, 6)] = 1;
    sameParity.givens[idxOf(0, 3, 6)] = 3;
    const hSamePar = getNextMove(sameParity, sameParity.givens.slice());
    expect(hSamePar.targetCell).toBe(idxOf(0, 1, 6));
    expect(hSamePar.digit).toBe(5);
    expect(hSamePar.technique).toBe("Parity Line");
    expect(hSamePar.explanation).toContain("light brown parity line");

    const multiSameParity = createEmptyPuzzle(6);
    multiSameParity.sameParityLines.push(
      [idxOf(0, 0, 6), idxOf(0, 1, 6)],
      [idxOf(0, 2, 6), idxOf(0, 3, 6)],
    );
    multiSameParity.givens[idxOf(0, 0, 6)] = 1;
    multiSameParity.givens[idxOf(0, 2, 6)] = 2;
    multiSameParity.givens[idxOf(0, 4, 6)] = 3;
    multiSameParity.givens[idxOf(0, 5, 6)] = 4;
    const spSolved = solveProvable(
      multiSameParity,
      multiSameParity.givens.slice(),
    );
    expect(spSolved.status).toBe("ok");
    expect(spSolved.solvedCells).toContainEqual({
      idx: idxOf(0, 1, 6),
      digit: 5,
    });
    expect(spSolved.solvedCells).toContainEqual({
      idx: idxOf(0, 3, 6),
      digit: 6,
    });

    const regionSum = createEmptyPuzzle(9);
    regionSum.regionSumLines.push([
      idxOf(0, 2, 9),
      idxOf(0, 3, 9),
      idxOf(0, 4, 9),
    ]);
    regionSum.givens[idxOf(0, 3, 9)] = 1;
    regionSum.givens[idxOf(0, 4, 9)] = 2;
    const hRs = getNextMove(regionSum, regionSum.givens.slice());
    expect(hRs.targetCell).toBe(idxOf(0, 2, 9));
    expect(hRs.digit).toBe(3);

    const tenLine = createEmptyPuzzle(9);
    tenLine.tenLines.push([
      idxOf(0, 0, 9),
      idxOf(0, 1, 9),
      idxOf(0, 2, 9),
      idxOf(0, 3, 9),
    ]);
    tenLine.givens[idxOf(0, 0, 9)] = 4;
    tenLine.givens[idxOf(0, 2, 9)] = 3;
    tenLine.givens[idxOf(0, 3, 9)] = 7;
    const hTl = getNextMove(tenLine, tenLine.givens.slice());
    expect(hTl.targetCell).toBe(idxOf(0, 1, 9));
    expect(hTl.digit).toBe(6);

    const quad = createEmptyPuzzle(9);
    quad.quadruples.push({ row: 1, col: 2, digits: [5, 5] });
    quad.givens[idxOf(1, 2, 9)] = 5;
    const hQuad = getNextMove(quad, quad.givens.slice());
    expect(hQuad.targetCell).toBe(idxOf(2, 3, 9));
    expect(hQuad.digit).toBe(5);
  });

  it("uses Chained Constraint Deduction when two variants must combine", () => {
    // R1C4 has Kropki white dot with R1C3=3 (Box 1) -> {2, 4}, AND is tip of
    // a thermo from R2C4=3 (Box 2) -> {4, 5, 6}. Neither variant alone forces
    // R1C4=4, so Step 3 must not misattribute it to Thermo alone; Step 4
    // combines them.
    const combined = createEmptyPuzzle(6);
    combined.kropkiMode = "partial";
    combined.kropki["h:0,2"] = "W";
    combined.thermos.push([idxOf(1, 3, 6), idxOf(0, 3, 6)]);
    combined.givens[idxOf(0, 2, 6)] = 3;
    combined.givens[idxOf(1, 3, 6)] = 3;

    const hint = getNextMove(combined, combined.givens.slice());
    expect(hint.type).toBe("move");
    expect(hint.technique).toBe("Chained Constraint Deduction");
    expect(hint.targetCell).toBe(idxOf(0, 3, 6));
    expect(hint.digit).toBe(4);
    // highlightCells should only include already-filled peers, not empty ones.
    for (const cellIdx of hint.highlightCells) {
      expect(combined.givens[cellIdx]).not.toBe(0);
    }
  });

  it("detects variant contradictions before returning early single-cell hints", () => {
    const contradictory = createEmptyPuzzle(6);
    contradictory.kropkiMode = "partial";
    contradictory.kropki["v:0,0"] = "W";
    contradictory.givens[idxOf(0, 1, 6)] = 1;
    contradictory.givens[idxOf(0, 2, 6)] = 2;
    contradictory.givens[idxOf(0, 3, 6)] = 3;
    contradictory.givens[idxOf(0, 4, 6)] = 4;
    contradictory.givens[idxOf(0, 5, 6)] = 5;
    contradictory.givens[idxOf(1, 0, 6)] = 4;

    const hint = getNextMove(contradictory, contradictory.givens.slice());
    expect(hint.type).toBe("unsolvable");
    expect(hint.targetCell).toBeNull();
    expect(hint.digit).toBeNull();
  });

  it("cites all constraints when multiple constraints in one variant jointly force a digit", () => {
    const twoDots = createEmptyPuzzle(6);
    twoDots.kropkiMode = "partial";
    twoDots.kropki["h:0,2"] = "W";
    twoDots.kropki["h:0,3"] = "W";
    twoDots.givens[idxOf(0, 2, 6)] = 3;
    twoDots.givens[idxOf(0, 4, 6)] = 5;

    const hint = getNextMove(twoDots, twoDots.givens.slice());
    expect(hint.type).toBe("move");
    expect(hint.targetCell).toBe(idxOf(0, 3, 6));
    expect(hint.digit).toBe(4);
    expect(hint.explanation).toContain("R1C3");
    expect(hint.explanation).toContain("R1C5");
    expect(new Set(hint.highlightCells)).toEqual(
      new Set([idxOf(0, 2, 6), idxOf(0, 3, 6), idxOf(0, 4, 6)]),
    );

    // Chained within one propagator pass: R1C3=3 -> R2C3 in {2,4} via v:0,2,
    // and h:1,2 narrows R2C4 from {3,6} to 3 while R2C3 remains {2,4}.
    const chainedDots = createEmptyPuzzle(6);
    chainedDots.kropkiMode = "partial";
    chainedDots.kropki["v:0,2"] = "W";
    chainedDots.kropki["h:1,2"] = "W";
    chainedDots.givens[idxOf(0, 2, 6)] = 3;
    chainedDots.givens[idxOf(1, 0, 6)] = 1;
    chainedDots.givens[idxOf(1, 1, 6)] = 5;
    chainedDots.givens[idxOf(2, 3, 6)] = 2;
    chainedDots.givens[idxOf(3, 3, 6)] = 4;

    const chainedHint = getNextMove(chainedDots, chainedDots.givens.slice());
    expect(chainedHint.type).toBe("move");
    expect(chainedHint.targetCell).toBe(idxOf(1, 3, 6));
    expect(chainedHint.digit).toBe(3);
    expect(chainedHint.explanation).toContain("R1C3");
    expect(chainedHint.explanation).toContain("R2C3");
    expect(chainedHint.explanation).toContain("R2C4");
    expect(new Set(chainedHint.highlightCells)).toEqual(
      new Set([idxOf(0, 2, 6), idxOf(1, 2, 6), idxOf(1, 3, 6)]),
    );

    // Single edge with both white Kropki dot and V: white dot alone allows
    // R1C3=1, R1C4=2, so both marks must be cited.
    const dualEdge = createEmptyPuzzle(6);
    dualEdge.givens[idxOf(2, 2, 6)] = 3;
    dualEdge.givens[idxOf(3, 2, 6)] = 4;
    dualEdge.givens[idxOf(4, 2, 6)] = 5;
    dualEdge.givens[idxOf(5, 2, 6)] = 6;
    dualEdge.kropkiMode = "partial";
    dualEdge.kropki["h:0,2"] = "W";
    dualEdge.xvMode = "partial";
    dualEdge.xv["h:0,2"] = "V";

    const dualHint = getNextMove(dualEdge, dualEdge.givens.slice());
    expect(dualHint.type).toBe("move");
    expect(dualHint.targetCell).toBe(idxOf(0, 2, 6));
    expect(dualHint.digit).toBe(2);
    expect(dualHint.technique).toBe("Combined Edge Constraints");
    expect(dualHint.explanation).toContain("white Kropki dot");
    expect(dualHint.explanation).toContain("V (sum 5)");

    // Multiple edges combining where one edge carries both W and V: exercises
    // describeReasonEntry and ensures technique is not mislabeled as white-only.
    // R2C3=2 (Box 1) with v:0,2=W restricts R1C3 to {1,3}, while h:0,2=W+V
    // restricts {R1C3, R1C4} to {2,3}, jointly forcing R1C3=3 (and R1C4=2 in Box 2).
    const multiDualEdge = createEmptyPuzzle(6);
    multiDualEdge.givens[idxOf(1, 2, 6)] = 2;
    multiDualEdge.kropkiMode = "partial";
    multiDualEdge.kropki["v:0,2"] = "W";
    multiDualEdge.kropki["h:0,2"] = "W";
    multiDualEdge.xvMode = "partial";
    multiDualEdge.xv["h:0,2"] = "V";

    const multiDualHint = getNextMove(
      multiDualEdge,
      multiDualEdge.givens.slice(),
    );
    expect(multiDualHint.type).toBe("move");
    expect(multiDualHint.targetCell).toBe(idxOf(0, 2, 6));
    expect(multiDualHint.digit).toBe(3);
    expect(multiDualHint.technique).not.toBe("White Kropki Dots");
    expect(multiDualHint.explanation).toContain("white Kropki dot");
    expect(multiDualHint.explanation).toContain("V (sum 5)");
  });

  it("attributes Locked Candidates and Naked Pairs to the exact elimination", () => {
    // 1. Direct Pointing Triple: Box 1 locks 7 into Row 2 (Row 1 blocked by
    //    R1C7=7, Row 3 cells in Box 1 filled), eliminating 7 from R2C4 which
    //    otherwise has candidates {7, 8} -> forces R2C4 = 8.
    const pointing = createEmptyPuzzle(9);
    pointing.givens[idxOf(1, 6, 9)] = 9;
    pointing.givens[idxOf(2, 0, 9)] = 1;
    pointing.givens[idxOf(2, 1, 9)] = 2;
    pointing.givens[idxOf(2, 2, 9)] = 3;
    pointing.givens[idxOf(0, 4, 9)] = 1;
    pointing.givens[idxOf(0, 5, 9)] = 2;
    pointing.givens[idxOf(1, 4, 9)] = 3;
    pointing.givens[idxOf(1, 5, 9)] = 4;
    pointing.givens[idxOf(2, 3, 9)] = 5;
    pointing.givens[idxOf(4, 3, 9)] = 6;
    pointing.givens[idxOf(0, 6, 9)] = 7;
    const pointingHint = getNextMove(pointing, pointing.givens.slice());
    expect(pointingHint.type).toBe("move");
    expect(pointingHint.technique).toBe("Locked Candidates / Naked Pair");
    expect(pointingHint.targetCell).toBe(idxOf(1, 3, 9));
    expect(pointingHint.digit).toBe(8);
    expect(pointingHint.explanation).toContain(
      "In Box 1, all candidates for 7 lie in Row 2 (Pointing)",
    );

    // 2. Multiple eliminations: Box 1 has an unrelated pointing pair of 9s in
    //    Row 1, while Row 9 has a Naked Pair {8, 9} at R9C1 & R9C2 that forces
    //    R9C3 = 5. The hint must cite the Naked Pair, not Box 1's pointing 9s.
    const p9 = createEmptyPuzzle(9);
    p9.givens[idxOf(1, 3, 9)] = 9;
    p9.givens[idxOf(2, 6, 9)] = 9;
    p9.givens[idxOf(8, 5, 9)] = 1;
    p9.givens[idxOf(8, 6, 9)] = 2;
    p9.givens[idxOf(8, 7, 9)] = 3;
    p9.givens[idxOf(8, 8, 9)] = 4;
    // Block 6 and 7 across Box 7, and block 5 in Col 1 & Col 2 (distinct boxes)
    // so R9C1 & R9C2 form Naked Pair {8, 9} while R9C3 has {5, 8, 9}.
    p9.givens[idxOf(6, 0, 9)] = 6;
    p9.givens[idxOf(6, 1, 9)] = 7;
    p9.givens[idxOf(3, 0, 9)] = 5;
    p9.givens[idxOf(0, 1, 9)] = 5;

    const hint = getNextMove(p9, p9.givens.slice());
    expect(hint.type).toBe("move");
    expect(hint.technique).toBe("Locked Candidates / Naked Pair");
    expect(hint.targetCell).toBe(idxOf(8, 2, 9));
    expect(hint.digit).toBe(5);
    expect(hint.explanation).toContain("Naked Pair {8, 9}");
    expect(hint.explanation).not.toContain("Pointing");

    // 3. Multiple pointing eliminations on the same target cell: R1C4 starts
    //    with {1, 6, 9}; Box 3 pointing 1s removes 1 and Box 3 pointing 9s
    //    removes 9 to leave 6. Both pointing eliminations must be cited.
    const multiPointing = createEmptyPuzzle(9);
    multiPointing.givens = parseGrid(
      "034070002" +
        "000000348" +
        "090002567" +
        "000760403" +
        "000800000" +
        "000020000" +
        "000500004" +
        "000000635" +
        "305000000",
      9,
    );
    const multiPointingHint = getNextMove(
      multiPointing,
      multiPointing.givens.slice(),
    );
    expect(multiPointingHint.type).toBe("move");
    expect(multiPointingHint.targetCell).toBe(idxOf(0, 3, 9));
    expect(multiPointingHint.digit).toBe(6);
    expect(multiPointingHint.explanation).toContain(
      "In Box 3, all candidates for 1 lie in Row 1 (Pointing)",
    );
    expect(multiPointingHint.explanation).toContain(
      "In Box 3, all candidates for 9 lie in Row 1 (Pointing)",
    );
    expect(new Set(multiPointingHint.highlightCells).size).toBe(
      multiPointingHint.highlightCells.length,
    );

    // 4. Transitive prerequisite: Box 1 pointing 7s in Column 1 removes 7 from
    //    R9C1 (not the target cell), turning {R9C1, R9C7} into Naked Pair
    //    {8, 9} in Row 9, which then forces R9C6 = 6.
    const transitive = createEmptyPuzzle(9);
    // Lock 7 into Column 1 of Box 1 (R1C1, R2C1).
    transitive.givens[idxOf(0, 2, 9)] = 4;
    transitive.givens[idxOf(1, 2, 9)] = 6;
    transitive.givens[idxOf(2, 6, 9)] = 7;
    transitive.givens[idxOf(4, 1, 9)] = 7;
    // Narrow Row 9: R9C1={7,8,9}, R9C6={6,8,9}, R9C7={8,9}.
    transitive.givens[idxOf(8, 1, 9)] = 1;
    transitive.givens[idxOf(8, 2, 9)] = 2;
    transitive.givens[idxOf(8, 3, 9)] = 3;
    transitive.givens[idxOf(8, 4, 9)] = 4;
    transitive.givens[idxOf(4, 0, 9)] = 5;
    transitive.givens[idxOf(5, 0, 9)] = 6;
    transitive.givens[idxOf(3, 5, 9)] = 5;
    transitive.givens[idxOf(5, 5, 9)] = 7;
    transitive.givens[idxOf(0, 6, 9)] = 5;
    transitive.givens[idxOf(3, 6, 9)] = 6;

    const transitiveHint = getNextMove(transitive, transitive.givens.slice());
    expect(transitiveHint.type).toBe("move");
    expect(transitiveHint.targetCell).toBe(idxOf(8, 5, 9));
    expect(transitiveHint.digit).toBe(6);
    expect(transitiveHint.explanation).toContain(
      "In Box 1, all candidates for 7 lie in Column 1 (Pointing)",
    );
    expect(transitiveHint.explanation).toContain("Naked Pair {8, 9}");
    expect(transitiveHint.highlightCells).toContain(idxOf(0, 0, 9));
    expect(transitiveHint.highlightCells).toContain(idxOf(8, 0, 9));
    expect(transitiveHint.highlightCells).toContain(idxOf(8, 5, 9));
  });

  it("falls back to Logical Proof (Contradiction) when simpler tiers cannot deduce a cell", () => {
    // Minimal 6x6 board where Steps 1-5 cannot deduce R1C1, but contradiction
    // refutation proves cells. Use a 6x6 Kropki + anti-knight puzzle or a
    // classic 9x9 hard puzzle state where no single/pair/pointing exists.
    // On a 6x6 grid with 3 cells left in a non-trivial X-Wing / coloring pattern,
    // or a classic puzzle with an X-Wing/skyscraper forcing a cell:
    const hardClassic = createEmptyPuzzle(9);
    // Arto Inkala's famous hard Sudoku (requires branching beyond singles/pairs)
    hardClassic.givens = parseGrid(
      "8........" +
        "..36....." +
        ".7..9.2.." +
        ".5...7..." +
        "....457.." +
        "...1...3." +
        "..1....68" +
        "..85...1." +
        ".9....4..",
      9,
    );
    const hint = getNextMove(hardClassic, hardClassic.givens.slice());
    expect(hint.type).toBe("move");
    expect(hint.technique).toBe("Logical Proof (Contradiction)");
    expect(hint.targetCell).not.toBeNull();
    expect(hint.digit).toBeGreaterThanOrEqual(1);
    expect(hint.digit).toBeLessThanOrEqual(9);
  });
});
