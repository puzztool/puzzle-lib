import type {
  BoxDims,
  CellCoords,
  ConflictReport,
  EdgeDir,
  EdgeInfo,
  GridSize,
  KropkiMark,
  SolveState,
  SudokuPuzzle,
  Units,
  VisiblePeersOptions,
  XvMark,
} from "./types.js";

/**
 * All 6 permutations of modulo-3 residue classes (0 = {3,6,9}, 1 = {1,4,7},
 * 2 = {2,5,8}). On a modular line, every 3 consecutive cells must contain one
 * digit from each class, so residue classes repeat in a fixed 3-cycle along the
 * line (`digit % 3 === perm[i % 3]`). Used for modular line conflict checking
 * and candidate propagation.
 */
export const MOD3_PERMS: readonly (readonly number[])[] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

export function getBoxDims(size: GridSize): BoxDims {
  return size === 6 ? { boxRows: 2, boxCols: 3 } : { boxRows: 3, boxCols: 3 };
}

export function maxSandwichSum(size: GridSize): number {
  // Digits 1 and `size` form the crusts, so the maximum interior sum is 2..(size - 1).
  return ((size - 1) * size) / 2 - 1;
}

export function idxOf(row: number, col: number, size: number): number {
  return row * size + col;
}

export function rcOf(idx: number, size: number): CellCoords {
  return { row: Math.floor(idx / size), col: idx % size };
}

export function cellName(idx: number, size: number): string {
  const { row, col } = rcOf(idx, size);
  return `R${row + 1}C${col + 1}`;
}

export function boxIndexOf(row: number, col: number, size: GridSize): number {
  const { boxRows, boxCols } = getBoxDims(size);
  const boxesPerRow = size / boxCols;
  return Math.floor(row / boxRows) * boxesPerRow + Math.floor(col / boxCols);
}

/**
 * Returns the 4 cell indices surrounding the interior intersection (row, col),
 * where 0 <= row < size - 1 and 0 <= col < size - 1.
 */
export function quadrupleCells(
  row: number,
  col: number,
  size: number,
): [number, number, number, number] {
  return [
    idxOf(row, col, size),
    idxOf(row, col + 1, size),
    idxOf(row + 1, col, size),
    idxOf(row + 1, col + 1, size),
  ];
}

/**
 * Splits a cell path into maximal contiguous segments lying within the same
 * box.
 */
export function splitLineIntoRegionSegments(
  line: readonly number[],
  size: GridSize,
): number[][] {
  const segments: number[][] = [];
  let currentSegment: number[] = [];
  let currentBox = -1;
  for (const idx of line) {
    const { row, col } = rcOf(idx, size);
    const box = boxIndexOf(row, col, size);
    if (box !== currentBox) {
      if (currentSegment.length > 0) segments.push(currentSegment);
      currentSegment = [idx];
      currentBox = box;
    } else {
      currentSegment.push(idx);
    }
  }
  if (currentSegment.length > 0) segments.push(currentSegment);
  return segments;
}

/**
 * Canonical edge key for two orthogonally adjacent cells.
 * Returns null if not orthogonally adjacent.
 */
export function edgeKey(
  row1: number,
  col1: number,
  row2: number,
  col2: number,
): string | null {
  if (row1 === row2 && Math.abs(col1 - col2) === 1) {
    return `h:${row1},${Math.min(col1, col2)}`;
  }
  if (col1 === col2 && Math.abs(row1 - row2) === 1) {
    return `v:${Math.min(row1, row2)},${col1}`;
  }
  return null;
}

export function parseEdgeKey(key: string, size: number): EdgeInfo {
  const colonIdx = key.indexOf(":");
  if (colonIdx === -1) {
    throw new Error(
      `Invalid edge key "${key}": expected "h:row,col" or "v:row,col"`,
    );
  }
  const rawDir = key.slice(0, colonIdx);
  if (rawDir !== "h" && rawDir !== "v") {
    throw new Error(`Invalid edge direction in "${key}": expected "h" or "v"`);
  }
  const dir: EdgeDir = rawDir;
  const parts = key.slice(colonIdx + 1).split(",");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error(`Invalid edge coordinates in "${key}"`);
  }
  const row = Number(parts[0]);
  const col = Number(parts[1]);
  const maxRow = dir === "h" ? size : size - 1;
  const maxCol = dir === "h" ? size - 1 : size;
  if (
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    row < 0 ||
    col < 0 ||
    row >= maxRow ||
    col >= maxCol
  ) {
    throw new Error(`Invalid edge coordinates in "${key}"`);
  }
  if (dir === "h") {
    return {
      key,
      dir,
      row,
      col,
      cellA: idxOf(row, col, size),
      cellB: idxOf(row, col + 1, size),
    };
  }
  return {
    key,
    dir,
    row,
    col,
    cellA: idxOf(row, col, size),
    cellB: idxOf(row + 1, col, size),
  };
}

export function allOrthogonalEdges(size: number): EdgeInfo[] {
  const edges: EdgeInfo[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (col + 1 < size) {
        edges.push({
          key: `h:${row},${col}`,
          dir: "h",
          row,
          col,
          cellA: idxOf(row, col, size),
          cellB: idxOf(row, col + 1, size),
        });
      }
      if (row + 1 < size) {
        edges.push({
          key: `v:${row},${col}`,
          dir: "v",
          row,
          col,
          cellA: idxOf(row, col, size),
          cellB: idxOf(row + 1, col, size),
        });
      }
    }
  }
  return edges;
}

export function createEmptyPuzzle(size: GridSize = 9): SudokuPuzzle {
  const cellCount = size * size;
  return {
    size,
    title: "",
    author: "",
    givens: new Array<number>(cellCount).fill(0),
    antiKnight: false,
    antiKing: false,
    nonConsecutive: false,
    kropkiMode: "none",
    xvMode: "none",
    thermos: [],
    cages: [],
    arrows: [],
    quadruples: [],
    palindromes: [],
    parityLines: [],
    sameParityLines: [],
    germanWhispers: [],
    renbans: [],
    modularLines: [],
    regionSumLines: [],
    tenLines: [],
    kropki: {},
    xv: {},
    sandwichRows: new Array<number | null>(size).fill(null),
    sandwichCols: new Array<number | null>(size).fill(null),
  };
}

export function clonePuzzle(puzzle: SudokuPuzzle): SudokuPuzzle {
  return {
    size: puzzle.size,
    title: puzzle.title,
    author: puzzle.author,
    givens: puzzle.givens.slice(),
    antiKnight: puzzle.antiKnight,
    antiKing: puzzle.antiKing,
    nonConsecutive: puzzle.nonConsecutive,
    kropkiMode: puzzle.kropkiMode,
    xvMode: puzzle.xvMode,
    thermos: puzzle.thermos.map((thermo) => thermo.slice()),
    cages: puzzle.cages.map((cage) => ({
      cells: cage.cells.slice(),
      sum: cage.sum,
    })),
    arrows: puzzle.arrows.map((arrow) => ({
      circle: arrow.circle,
      shaft: arrow.shaft.slice(),
    })),
    quadruples: puzzle.quadruples.map((quad) => ({
      row: quad.row,
      col: quad.col,
      digits: quad.digits.slice(),
    })),
    palindromes: puzzle.palindromes.map((line) => line.slice()),
    parityLines: puzzle.parityLines.map((line) => line.slice()),
    sameParityLines: puzzle.sameParityLines.map((line) => line.slice()),
    germanWhispers: puzzle.germanWhispers.map((line) => line.slice()),
    renbans: puzzle.renbans.map((line) => line.slice()),
    modularLines: puzzle.modularLines.map((line) => line.slice()),
    regionSumLines: puzzle.regionSumLines.map((line) => line.slice()),
    tenLines: puzzle.tenLines.map((line) => line.slice()),
    kropki: { ...puzzle.kropki },
    xv: { ...puzzle.xv },
    sandwichRows: puzzle.sandwichRows.slice(),
    sandwichCols: puzzle.sandwichCols.slice(),
  };
}

export function createEmptySolveState(size: GridSize = 9): SolveState {
  const cellCount = size * size;
  return {
    values: new Array<number>(cellCount).fill(0),
    centerMarks: new Array<number>(cellCount).fill(0),
    edgeMarks: new Array<number>(cellCount).fill(0),
    colors: new Array<number>(cellCount).fill(0),
  };
}

export function cloneSolveState(state: SolveState): SolveState {
  return {
    values: state.values.slice(),
    centerMarks: state.centerMarks.slice(),
    edgeMarks: state.edgeMarks.slice(),
    colors: state.colors.slice(),
  };
}

export function getEffectiveBoard(
  puzzle: SudokuPuzzle,
  solveState?: SolveState | null,
): number[] {
  const cellCount = puzzle.size * puzzle.size;
  const board = new Array<number>(cellCount);
  for (let i = 0; i < cellCount; i++) {
    board[i] = puzzle.givens[i] || (solveState ? solveState.values[i] : 0) || 0;
  }
  return board;
}

export function isKropkiActive(puzzle: SudokuPuzzle): boolean {
  return (
    puzzle.kropkiMode !== "none" &&
    (puzzle.kropkiMode === "full" || Object.keys(puzzle.kropki).length > 0)
  );
}

export function isXvActive(puzzle: SudokuPuzzle): boolean {
  return (
    puzzle.xvMode !== "none" &&
    (puzzle.xvMode === "full" || Object.keys(puzzle.xv).length > 0)
  );
}

export function hasConflicts(report: ConflictReport): boolean {
  return (
    report.conflictCells.size > 0 ||
    report.conflictEdges.size > 0 ||
    report.conflictQuads.size > 0 ||
    report.conflictSandwichRows.size > 0 ||
    report.conflictSandwichCols.size > 0
  );
}

/**
 * Returns Set of peer indices visible from `idx`:
 * row, column, box, plus knight's moves (if antiKnight), king's moves (if
 * antiKing), same killer cage (if includeCages), and same renban line (if
 * includeRenbans).
 */
export function getVisiblePeers(
  puzzle: SudokuPuzzle,
  idx: number,
  {
    includeKnight = true,
    includeKing = true,
    includeCages = false,
    includeRenbans = false,
  }: VisiblePeersOptions = {},
): Set<number> {
  const size = puzzle.size;
  const { row, col } = rcOf(idx, size);
  const { boxRows, boxCols } = getBoxDims(size);
  const peers = new Set<number>();

  for (let peerCol = 0; peerCol < size; peerCol++) {
    if (peerCol !== col) peers.add(idxOf(row, peerCol, size));
  }
  for (let peerRow = 0; peerRow < size; peerRow++) {
    if (peerRow !== row) peers.add(idxOf(peerRow, col, size));
  }
  const boxStartRow = Math.floor(row / boxRows) * boxRows;
  const boxStartCol = Math.floor(col / boxCols) * boxCols;
  for (let peerRow = boxStartRow; peerRow < boxStartRow + boxRows; peerRow++) {
    for (
      let peerCol = boxStartCol;
      peerCol < boxStartCol + boxCols;
      peerCol++
    ) {
      const peerIdx = idxOf(peerRow, peerCol, size);
      if (peerIdx !== idx) peers.add(peerIdx);
    }
  }

  if (includeKnight && puzzle.antiKnight) {
    const knightDeltas = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    for (const [rowDelta, colDelta] of knightDeltas) {
      const nextRow = row + rowDelta;
      const nextCol = col + colDelta;
      if (nextRow >= 0 && nextRow < size && nextCol >= 0 && nextCol < size) {
        peers.add(idxOf(nextRow, nextCol, size));
      }
    }
  }

  if (includeKing && puzzle.antiKing) {
    // Orthogonal neighbors are already in row/col; add diagonal king moves.
    const diagonalDeltas = [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
    for (const [rowDelta, colDelta] of diagonalDeltas) {
      const nextRow = row + rowDelta;
      const nextCol = col + colDelta;
      if (nextRow >= 0 && nextRow < size && nextCol >= 0 && nextCol < size) {
        peers.add(idxOf(nextRow, nextCol, size));
      }
    }
  }

  if (includeCages && puzzle.cages.length > 0) {
    for (const cage of puzzle.cages) {
      if (cage.cells.includes(idx)) {
        for (const other of cage.cells) {
          if (other !== idx) peers.add(other);
        }
      }
    }
  }

  if (includeRenbans && puzzle.renbans.length > 0) {
    for (const line of puzzle.renbans) {
      if (line.includes(idx)) {
        for (const other of line) {
          if (other !== idx) peers.add(other);
        }
      }
    }
  }

  return peers;
}

export function getUnits(size: GridSize): Units {
  const { boxRows, boxCols } = getBoxDims(size);
  const rows: number[][] = [];
  const cols: number[][] = [];
  const boxes: number[][] = [];

  for (let row = 0; row < size; row++) {
    const rowCells: number[] = [];
    for (let col = 0; col < size; col++) rowCells.push(idxOf(row, col, size));
    rows.push(rowCells);
  }
  for (let col = 0; col < size; col++) {
    const colCells: number[] = [];
    for (let row = 0; row < size; row++) colCells.push(idxOf(row, col, size));
    cols.push(colCells);
  }
  for (let boxStartRow = 0; boxStartRow < size; boxStartRow += boxRows) {
    for (let boxStartCol = 0; boxStartCol < size; boxStartCol += boxCols) {
      const boxCells: number[] = [];
      for (let row = boxStartRow; row < boxStartRow + boxRows; row++) {
        for (let col = boxStartCol; col < boxStartCol + boxCols; col++) {
          boxCells.push(idxOf(row, col, size));
        }
      }
      boxes.push(boxCells);
    }
  }
  return { rows, cols, boxes };
}

/**
 * Check if two digits satisfy a Kropki constraint ('W', 'B', or null for
 * unmarked in full Kropki).
 */
export function satisfiesKropki(
  digitA: number,
  digitB: number,
  mark: KropkiMark | null,
  isFullMode: boolean,
): boolean {
  if (mark === "W") return Math.abs(digitA - digitB) === 1;
  if (mark === "B") return digitA === 2 * digitB || digitB === 2 * digitA;
  if (isFullMode) {
    return (
      Math.abs(digitA - digitB) !== 1 &&
      digitA !== 2 * digitB &&
      digitB !== 2 * digitA
    );
  }
  return true;
}

/**
 * Check if two digits satisfy an XV constraint ('X', 'V', or null for unmarked
 * in full XV).
 */
export function satisfiesXV(
  digitA: number,
  digitB: number,
  mark: XvMark | null,
  isFullMode: boolean,
): boolean {
  if (mark === "X") return digitA + digitB === 10;
  if (mark === "V") return digitA + digitB === 5;
  if (isFullMode) {
    return digitA + digitB !== 10 && digitA + digitB !== 5;
  }
  return true;
}

export function getActiveVariantTags(puzzle: SudokuPuzzle): string[] {
  const tags: string[] = [];
  tags.push(`${puzzle.size}×${puzzle.size}`);
  if (puzzle.antiKnight) tags.push("Anti-Knight");
  if (puzzle.antiKing) tags.push("Anti-King");
  if (puzzle.nonConsecutive) tags.push("Nonconsecutive");
  if (puzzle.thermos.length > 0) tags.push("Thermo");
  if (puzzle.cages.length > 0) tags.push("Killer");
  if (puzzle.arrows.length > 0) tags.push("Arrow");
  if (puzzle.quadruples.length > 0) tags.push("Quadruples");
  if (puzzle.palindromes.length > 0) tags.push("Palindrome");
  if (puzzle.parityLines.length > 0) tags.push("Alt. Parity");
  if (puzzle.sameParityLines.length > 0) tags.push("Parity");
  if (puzzle.germanWhispers.length > 0) tags.push("German Whispers");
  if (puzzle.renbans.length > 0) tags.push("Renban");
  if (puzzle.modularLines.length > 0) tags.push("Modular");
  if (puzzle.regionSumLines.length > 0) tags.push("Region Sum");
  if (puzzle.tenLines.length > 0) tags.push("10-Lines");
  const hasSandwich =
    puzzle.sandwichRows.some((val) => val !== null) ||
    puzzle.sandwichCols.some((val) => val !== null);
  if (hasSandwich) tags.push("Sandwich");
  if (isKropkiActive(puzzle)) {
    tags.push(puzzle.kropkiMode === "full" ? "Full Kropki" : "Partial Kropki");
  }
  if (isXvActive(puzzle)) {
    tags.push(puzzle.xvMode === "full" ? "Full XV" : "Partial XV");
  }
  return tags;
}

export function maskToDigits(mask: number, size = 9): number[] {
  const out: number[] = [];
  for (let digit = 1; digit <= size; digit++) {
    if (mask & (1 << (digit - 1))) out.push(digit);
  }
  return out;
}

export function countBits(mask: number): number {
  let remaining = mask;
  let count = 0;
  while (remaining) {
    remaining &= remaining - 1;
    count++;
  }
  return count;
}
