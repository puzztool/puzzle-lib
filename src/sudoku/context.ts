import {
  allOrthogonalEdges,
  getUnits,
  getVisiblePeers,
  quadrupleCells,
  satisfiesKropki,
  satisfiesXV,
  splitLineIntoRegionSegments,
} from "./model.js";
import type {
  ArrowConstraint,
  GridSize,
  KillerCage,
  KropkiMark,
  SudokuPuzzle,
  Units,
  XvMark,
} from "./types.js";

export type PropagationResult = -1 | 0 | 1;

export interface SandwichSubset {
  mask: number;
  len: number;
}

export interface UnitInfo {
  type: "row" | "col" | "box";
  index: number;
  label: string;
  cells: number[];
}

export interface ConstrainedEdge {
  key: string;
  cellA: number;
  cellB: number;
  kropkiMark: KropkiMark | null;
  xvMark: XvMark | null;
  isFullKropki: boolean;
  isFullXv: boolean;
  nonConsecutive: boolean;
  compat: Uint16Array;
}

export interface CompiledQuadruple {
  row: number;
  col: number;
  digits: number[];
  cells: [number, number, number, number];
  reqCounts: Uint8Array;
  reqMask: number;
  totalReq: number;
  priorPeers: number[][];
}

export interface CompiledArrow extends ArrowConstraint {
  priorPeers: number[][];
  shaftPeersCircle: boolean[];
}

export interface CompiledRegionSumSegment {
  cells: number[];
  weights: number[];
}

export interface CompiledRegionSum {
  line: number[];
  segments: CompiledRegionSumSegment[];
}

export interface CompiledSandwich {
  isRow: boolean;
  index: number;
  label: string;
  cells: number[];
  sum: number;
}

export interface CompiledCage extends KillerCage {
  sum: number;
}

export interface SolverContext {
  puzzle: SudokuPuzzle;
  size: GridSize;
  cellCount: number;
  allMask: number;
  oddMask: number;
  evenMask: number;
  modMasks: [number, number, number];
  gwCompat: Uint16Array;
  units: UnitInfo[];
  unitsObj: Units;
  peers: number[][];
  peerSets: Array<Set<number>>;
  constrainedEdges: ConstrainedEdge[];
  thermos: number[][];
  sumCages: CompiledCage[];
  arrows: CompiledArrow[];
  quadruples: CompiledQuadruple[];
  palindromes: number[][];
  parityLines: number[][];
  sameParityLines: number[][];
  germanWhispers: number[][];
  renbans: number[][];
  modularLines: number[][];
  regionSumLines: CompiledRegionSum[];
  tenLines: number[][];
  sandwiches: CompiledSandwich[];
  sandwichSubsets: Map<number, SandwichSubset[]>;
  midAllMask: number;
}

export interface SolverState {
  cand: Uint16Array;
  val: Uint8Array;
}

export type ReasonLogEntry =
  | { kind: "thermo"; cell: number; related: number[] }
  | { kind: "edge"; cell: number; edge: ConstrainedEdge; related: number[] }
  | { kind: "palindrome"; cell: number; partner: number; related: number[] }
  | { kind: "parity"; cell: number; related: number[] }
  | { kind: "sameParity"; cell: number; related: number[] }
  | { kind: "whisper"; cell: number; neighbor: number; related: number[] }
  | { kind: "renban"; cell: number; related: number[] }
  | { kind: "modular"; cell: number; related: number[] }
  | {
      kind: "quadruple";
      cell: number;
      quad: CompiledQuadruple;
      related: number[];
    }
  | { kind: "regionsum"; cell: number; related: number[] }
  | { kind: "tenline"; cell: number; related: number[] }
  | { kind: "cage"; cell: number; cage: CompiledCage; related: number[] }
  | { kind: "arrow"; cell: number; arrow: CompiledArrow; related: number[] }
  | {
      kind: "sandwich";
      cell: number;
      sandwich: CompiledSandwich;
      related: number[];
    };

// Cap DFS exploration inside exact sum-tuple propagators so pathological
// unconstrained cages/arrows/region-sum segments fall back to O(k) bounds
// pruning instead of stalling propagation.
export const EXACT_TUPLE_MAX_STEPS = 4000;

// Prefer monotonic performance.now() when available so wall-clock jumps cannot
// prematurely abort or extend solver time budgets.
export function nowMs(): number {
  const perf = (globalThis as unknown as { performance?: { now(): number } })
    .performance;
  return perf ? perf.now() : Date.now();
}

// Cache of subsets of {2..(size-1)} grouped by their sum, keyed by size.
const sandwichSubsetCache = new Map<number, Map<number, SandwichSubset[]>>();

export function getSandwichSubsets(
  size: number,
): Map<number, SandwichSubset[]> {
  const cached = sandwichSubsetCache.get(size);
  if (cached) return cached;
  const bySum = new Map<number, SandwichSubset[]>();
  const midDigits: number[] = [];
  for (let digit = 2; digit <= size - 1; digit++) midDigits.push(digit);
  const count = midDigits.length;
  const total = 1 << count;
  for (let subsetBits = 0; subsetBits < total; subsetBits++) {
    let sum = 0;
    let digitMask = 0;
    let len = 0;
    for (let i = 0; i < count; i++) {
      if (subsetBits & (1 << i)) {
        const digit = midDigits[i];
        sum += digit;
        digitMask |= 1 << (digit - 1);
        len++;
      }
    }
    let list = bySum.get(sum);
    if (!list) {
      list = [];
      bySum.set(sum, list);
    }
    list.push({ mask: digitMask, len });
  }
  sandwichSubsetCache.set(size, bySum);
  return bySum;
}

export function bitToDigit(bit: number): number {
  return (Math.clz32(bit) ^ 31) + 1;
}

export function lowestDigit(mask: number): number {
  return mask === 0 ? 0 : (Math.clz32(mask & -mask) ^ 31) + 1;
}

export function highestDigit(mask: number): number {
  return mask === 0 ? 0 : (Math.clz32(mask) ^ 31) + 1;
}

/**
 * Exact O(k^3) Generalized Arc Consistency for an AllDiff bijection between
 * `k` cells and `k` digits specified by `digitMask` (where popcount(digitMask)
 * === k <= 9). Returns true if at least one bijection exists, and ORs supported
 * digit bits into `outSupport[0..k-1]`.
 */
export function allDiffBijectionSupport(
  cellMasks: Uint16Array,
  digitMask: number,
  outSupport: Uint16Array,
): boolean {
  const k = cellMasks.length;
  if (k === 0) return true;

  let union = 0;
  for (let i = 0; i < k; i++) {
    const allowed = cellMasks[i] & digitMask;
    if (allowed === 0) return false;
    union |= allowed;
  }
  if (union !== digitMask) return false;

  const digitBits = new Uint16Array(k);
  let remainingDigitsMask = digitMask;
  let digitIdx = 0;
  while (remainingDigitsMask) {
    const bit = remainingDigitsMask & -remainingDigitsMask;
    remainingDigitsMask ^= bit;
    digitBits[digitIdx++] = bit;
  }

  const adj = new Uint16Array(k);
  for (let i = 0; i < k; i++) {
    const cellMask = cellMasks[i] & digitMask;
    let adjMask = 0;
    for (let j = 0; j < k; j++) {
      if (cellMask & digitBits[j]) adjMask |= 1 << j;
    }
    adj[i] = adjMask;
  }

  const matchDigit = new Int8Array(k).fill(-1);
  const matchCell = new Int8Array(k).fill(-1);

  const augment = (cellPos: number, visited: number[]): boolean => {
    let candidates = adj[cellPos];
    while (candidates) {
      const bit = candidates & -candidates;
      candidates ^= bit;
      const digitPos = Math.clz32(bit) ^ 31;
      if (visited[0] & bit) continue;
      visited[0] |= bit;
      if (
        matchDigit[digitPos] === -1 ||
        augment(matchDigit[digitPos], visited)
      ) {
        matchDigit[digitPos] = cellPos;
        matchCell[cellPos] = digitPos;
        return true;
      }
    }
    return false;
  };

  for (let i = 0; i < k; i++) {
    const visited = [0];
    if (!augment(i, visited)) return false;
  }

  // By Régin's theorem for a perfect matching (bijection), a non-matching edge
  // (u -> digit j) participates in some valid bijection iff u and matchDigit[j]
  // belong to the same SCC in the residual graph formed by contracting matched
  // pairs (edges u -> matchDigit[j] for every allowed j != matchCell[u]).
  const reach = new Uint16Array(k);
  for (let u = 0; u < k; u++) {
    let candidates = adj[u];
    while (candidates) {
      const bit = candidates & -candidates;
      candidates ^= bit;
      const digitPos = Math.clz32(bit) ^ 31;
      const matchedPeer = matchDigit[digitPos];
      if (matchedPeer !== u) reach[u] |= 1 << matchedPeer;
    }
  }
  // Because k <= 9, bit-parallel Floyd-Warshall computes full SCC reachability
  // in at most 9*9 bitwise ops without recursion or Tarjan stack allocations.
  for (let mid = 0; mid < k; mid++) {
    const midBit = 1 << mid;
    const reachFromMid = reach[mid];
    for (let u = 0; u < k; u++) {
      if (reach[u] & midBit) reach[u] |= reachFromMid;
    }
  }

  for (let u = 0; u < k; u++) {
    outSupport[u] |= digitBits[matchCell[u]];
    let nonMatching = adj[u] & ~(1 << matchCell[u]);
    const uBit = 1 << u;
    while (nonMatching) {
      const bit = nonMatching & -nonMatching;
      nonMatching ^= bit;
      const digitPos = Math.clz32(bit) ^ 31;
      if (reach[matchDigit[digitPos]] & uBit) {
        outSupport[u] |= digitBits[digitPos];
      }
    }
  }

  return true;
}

export function buildContext(puzzle: SudokuPuzzle): SolverContext {
  const size = puzzle.size;
  const cellCount = size * size;
  const allMask = (1 << size) - 1;
  const unitsObj = getUnits(size);

  const units: UnitInfo[] = [];
  unitsObj.rows.forEach((cells, i) =>
    units.push({ type: "row", index: i, label: `Row ${i + 1}`, cells }),
  );
  unitsObj.cols.forEach((cells, i) =>
    units.push({ type: "col", index: i, label: `Column ${i + 1}`, cells }),
  );
  unitsObj.boxes.forEach((cells, i) =>
    units.push({ type: "box", index: i, label: `Box ${i + 1}`, cells }),
  );

  const peerSets: Array<Set<number>> = new Array(cellCount);
  const peers: number[][] = new Array(cellCount);
  for (let i = 0; i < cellCount; i++) {
    const peerSet = getVisiblePeers(puzzle, i, {
      includeKnight: true,
      includeKing: true,
      includeCages: true,
      includeRenbans: true,
    });
    peerSets[i] = peerSet;
    peers[i] = Array.from(peerSet);
  }

  const kropkiEnabled = puzzle.kropkiMode !== "none";
  const xvEnabled = puzzle.xvMode !== "none";
  const isFullKropki = puzzle.kropkiMode === "full";
  const isFullXv = puzzle.xvMode === "full";
  const nonConsecutive = puzzle.nonConsecutive;
  const constrainedEdges: ConstrainedEdge[] = [];
  for (const edge of allOrthogonalEdges(size)) {
    const kropkiMark: KropkiMark | null = kropkiEnabled
      ? puzzle.kropki[edge.key] || null
      : null;
    const xvMark: XvMark | null = xvEnabled
      ? puzzle.xv[edge.key] || null
      : null;
    if (
      !kropkiMark &&
      !xvMark &&
      !isFullKropki &&
      !isFullXv &&
      !nonConsecutive
    ) {
      continue;
    }
    const compat = new Uint16Array(size + 1);
    for (let digitA = 1; digitA <= size; digitA++) {
      let compatMask = 0;
      for (let digitB = 1; digitB <= size; digitB++) {
        if (digitA === digitB) continue;
        if (nonConsecutive && Math.abs(digitA - digitB) === 1) continue;
        if (
          (kropkiMark || isFullKropki) &&
          !satisfiesKropki(digitA, digitB, kropkiMark, isFullKropki)
        ) {
          continue;
        }
        if (
          (xvMark || isFullXv) &&
          !satisfiesXV(digitA, digitB, xvMark, isFullXv)
        ) {
          continue;
        }
        compatMask |= 1 << (digitB - 1);
      }
      compat[digitA] = compatMask;
    }
    constrainedEdges.push({
      key: edge.key,
      cellA: edge.cellA,
      cellB: edge.cellB,
      kropkiMark,
      xvMark,
      isFullKropki,
      isFullXv,
      nonConsecutive,
      compat,
    });
  }

  let oddMask = 0;
  let evenMask = 0;
  const modMasks: [number, number, number] = [0, 0, 0];
  const gwCompat = new Uint16Array(size + 1);
  for (let digit = 1; digit <= size; digit++) {
    const bit = 1 << (digit - 1);
    if (digit & 1) oddMask |= bit;
    else evenMask |= bit;
    modMasks[digit % 3] |= bit;
    let whisperMask = 0;
    for (let otherDigit = 1; otherDigit <= size; otherDigit++) {
      if (Math.abs(digit - otherDigit) >= 5) {
        whisperMask |= 1 << (otherDigit - 1);
      }
    }
    gwCompat[digit] = whisperMask;
  }

  const quadruples: CompiledQuadruple[] = puzzle.quadruples
    .filter((quad) => quad.digits.length > 0)
    .map((quad) => {
      const cells = quadrupleCells(quad.row, quad.col, size);
      const reqCounts = new Uint8Array(size + 1);
      let reqMask = 0;
      for (const digit of quad.digits) {
        if (digit >= 1 && digit <= size) {
          reqCounts[digit]++;
          reqMask |= 1 << (digit - 1);
        }
      }
      const priorPeers = cells.map((cellIdx, pos) => {
        const earlierPeers: number[] = [];
        for (let prevPos = 0; prevPos < pos; prevPos++) {
          if (peerSets[cellIdx].has(cells[prevPos])) earlierPeers.push(prevPos);
        }
        return earlierPeers;
      });
      return {
        row: quad.row,
        col: quad.col,
        digits: quad.digits,
        cells,
        reqCounts,
        reqMask,
        totalReq: quad.digits.length,
        priorPeers,
      };
    });

  // Precompute static peer relationships for each arrow once so propagateArrows
  // avoids rebuilding them on every propagation step during backtracking.
  const arrows: CompiledArrow[] = puzzle.arrows.map((arrow) => {
    const priorPeers = arrow.shaft.map((cellIdx, pos) => {
      const earlierPeers: number[] = [];
      for (let prevPos = 0; prevPos < pos; prevPos++) {
        if (peerSets[cellIdx].has(arrow.shaft[prevPos])) {
          earlierPeers.push(prevPos);
        }
      }
      return earlierPeers;
    });
    const shaftPeersCircle = arrow.shaft.map((cellIdx) =>
      peerSets[cellIdx].has(arrow.circle),
    );
    return {
      circle: arrow.circle,
      shaft: arrow.shaft,
      priorPeers,
      shaftPeersCircle,
    };
  });

  const regionSumLines: CompiledRegionSum[] = puzzle.regionSumLines
    .map((line) => ({
      line,
      segments: splitLineIntoRegionSegments(line, size).map((rawSegment) => {
        const counts = new Map<number, number>();
        for (const idx of rawSegment) {
          counts.set(idx, (counts.get(idx) ?? 0) + 1);
        }
        const cells: number[] = [];
        const weights: number[] = [];
        for (const [idx, weight] of counts.entries()) {
          cells.push(idx);
          weights.push(weight);
        }
        return { cells, weights };
      }),
    }))
    .filter((entry) => entry.segments.length >= 2);

  const sandwiches: CompiledSandwich[] = [];
  for (let row = 0; row < size; row++) {
    const val = puzzle.sandwichRows[row];
    if (val !== null && val !== undefined) {
      sandwiches.push({
        isRow: true,
        index: row,
        label: `Row ${row + 1}`,
        cells: unitsObj.rows[row],
        sum: val,
      });
    }
  }
  for (let col = 0; col < size; col++) {
    const val = puzzle.sandwichCols[col];
    if (val !== null && val !== undefined) {
      sandwiches.push({
        isRow: false,
        index: col,
        label: `Column ${col + 1}`,
        cells: unitsObj.cols[col],
        sum: val,
      });
    }
  }

  const sumCages: CompiledCage[] = puzzle.cages.filter(
    (cage): cage is CompiledCage =>
      cage.sum !== null && cage.sum !== undefined && cage.cells.length > 0,
  );

  return {
    puzzle,
    size,
    cellCount,
    allMask,
    oddMask,
    evenMask,
    modMasks,
    gwCompat,
    units,
    unitsObj,
    peers,
    peerSets,
    constrainedEdges,
    thermos: puzzle.thermos,
    sumCages,
    arrows,
    quadruples,
    palindromes: puzzle.palindromes.filter((line) => line.length >= 2),
    parityLines: puzzle.parityLines.filter((line) => line.length >= 2),
    sameParityLines: puzzle.sameParityLines.filter((line) => line.length >= 2),
    germanWhispers: puzzle.germanWhispers.filter((line) => line.length >= 2),
    renbans: puzzle.renbans.filter((line) => line.length >= 2),
    modularLines: puzzle.modularLines.filter((line) => line.length >= 2),
    regionSumLines,
    tenLines: puzzle.tenLines.filter((line) => line.length >= 2),
    sandwiches,
    sandwichSubsets: getSandwichSubsets(size),
    midAllMask: allMask & ~1 & ~(1 << (size - 1)),
  };
}

export function initState(
  ctx: SolverContext,
  board: readonly number[],
): SolverState | null {
  const { cellCount, allMask } = ctx;
  const cand = new Uint16Array(cellCount);
  const val = new Uint8Array(cellCount);
  cand.fill(allMask);

  for (let i = 0; i < cellCount; i++) {
    const digit = board[i];
    if (digit) {
      if (!assign(ctx, cand, val, i, digit)) {
        return null;
      }
    }
  }
  return { cand, val };
}

export function cloneState(state: SolverState): SolverState {
  return {
    cand: state.cand.slice(),
    val: state.val.slice(),
  };
}

export function assign(
  ctx: SolverContext,
  cand: Uint16Array,
  val: Uint8Array,
  idx: number,
  digit: number,
): boolean {
  const bit = 1 << (digit - 1);
  if ((cand[idx] & bit) === 0) return false;
  cand[idx] = bit;
  val[idx] = digit;
  const peerList = ctx.peers[idx];
  for (let k = 0; k < peerList.length; k++) {
    const peerIdx = peerList[k];
    if (cand[peerIdx] & bit) {
      cand[peerIdx] &= ~bit;
      if (cand[peerIdx] === 0) return false;
    }
  }
  return true;
}
