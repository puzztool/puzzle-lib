export type GridSize = 6 | 9;
export type KropkiMode = "none" | "partial" | "full";
export type XvMode = "none" | "partial" | "full";
export type KropkiMark = "W" | "B";
export type XvMark = "X" | "V";
export type EdgeDir = "h" | "v";

export interface BoxDims {
  boxRows: number;
  boxCols: number;
}

export interface CellCoords {
  row: number;
  col: number;
}

export interface EdgeInfo {
  key: string;
  dir: EdgeDir;
  row: number;
  col: number;
  cellA: number;
  cellB: number;
}

export interface Units {
  rows: number[][];
  cols: number[][];
  boxes: number[][];
}

export interface KillerCage {
  cells: number[];
  sum: number | null;
}

export interface ArrowConstraint {
  circle: number;
  shaft: number[];
}

export interface QuadrupleConstraint {
  row: number;
  col: number;
  digits: number[];
}

export interface SudokuPuzzle {
  size: GridSize;
  title: string;
  author: string;
  givens: number[];
  antiKnight: boolean;
  antiKing: boolean;
  nonConsecutive: boolean;
  kropkiMode: KropkiMode;
  xvMode: XvMode;
  thermos: number[][];
  cages: KillerCage[];
  arrows: ArrowConstraint[];
  quadruples: QuadrupleConstraint[];
  palindromes: number[][];
  parityLines: number[][];
  sameParityLines: number[][];
  germanWhispers: number[][];
  renbans: number[][];
  modularLines: number[][];
  regionSumLines: number[][];
  tenLines: number[][];
  kropki: Record<string, KropkiMark>;
  xv: Record<string, XvMark>;
  sandwichRows: Array<number | null>;
  sandwichCols: Array<number | null>;
}

export interface SolveState {
  values: number[];
  centerMarks: number[];
  edgeMarks: number[];
  colors: number[];
}

export interface VisiblePeersOptions {
  includeKnight?: boolean;
  includeKing?: boolean;
  includeCages?: boolean;
  includeRenbans?: boolean;
}

export interface ConflictReport {
  conflictCells: Set<number>;
  conflictEdges: Set<string>;
  conflictQuads: Set<string>;
  conflictSandwichRows: Set<number>;
  conflictSandwichCols: Set<number>;
  messages: string[];
}

export interface SolvedCell {
  idx: number;
  digit: number;
}

export interface SolveProvableOptions {
  totalTimeMs?: number;
}

export interface SolveProvableResult {
  status: "conflict" | "already_solved" | "unsolvable" | "ok";
  conflicts?: ConflictReport;
  message?: string;
  solvedCells: SolvedCell[];
  ambiguousCells?: number[];
  ambiguousCount: number;
  uncheckedCells?: number[];
  uncheckedCount?: number;
  totalEmpty?: number;
  timedOut?: boolean;
  unique: boolean;
  witnessCount?: number;
}

export type HintType =
  "move" | "conflict" | "solved" | "unsolvable" | "ambiguous";

export interface HintResult {
  type: HintType;
  technique?: string;
  title: string;
  explanation: string;
  targetCell: number | null;
  digit: number | null;
  highlightCells: number[];
}
