/**
 * Exact Provable-Only Sudoku Variant Solver.
 *
 * `solveProvable` fills ONLY cells that hold the exact same value across ALL
 * valid solutions. Cells that vary between valid solutions are left blank.
 */

import { findConflicts } from "./conflicts.js";
import {
  assign,
  bitToDigit,
  buildContext,
  cloneState,
  initState,
  nowMs,
} from "./context.js";
import type { SolverContext, SolverState } from "./context.js";
import { countBits, hasConflicts } from "./model.js";
import { propagate } from "./propagators.js";
import type {
  SolveProvableOptions,
  SolveProvableResult,
  SolvedCell,
  SudokuPuzzle,
} from "./types.js";

type SearchResult =
  | { status: "solution"; val: Uint8Array }
  | { status: "unsat" }
  | { status: "timeout" };

// Use a larger backtracking budget to find the initial solution (which may
// require deep search on hard variants) and a tighter budget per cell when
// proving uniqueness across all empty cells.
const FIRST_SOLUTION_NODE_BUDGET = 45000;
const ALT_SOLUTION_NODE_BUDGET = 12000;

/**
 * MRV Backtracking solver finding ONE valid solution within nodeBudget and
 * optional wall-clock deadline.
 */
function findOneSolution(
  ctx: SolverContext,
  startState: SolverState,
  nodeBudget = 30000,
  deadlineMs = Infinity,
): SearchResult {
  let nodes = 0;
  let timedOut = false;

  const search = (state: SolverState): Uint8Array | null => {
    if (++nodes > nodeBudget) {
      timedOut = true;
      return null;
    }
    // Check the clock periodically rather than on every node to avoid timer
    // call overhead while still bounding worst-case propagation latency.
    if (
      deadlineMs !== Infinity &&
      (nodes === 1 || (nodes & 63) === 0) &&
      nowMs() > deadlineMs
    ) {
      timedOut = true;
      return null;
    }
    if (!propagate(ctx, state)) return null;

    let bestIdx = -1;
    let bestCount = 99;
    for (let i = 0; i < ctx.cellCount; i++) {
      if (state.val[i] === 0) {
        const candidateCount = countBits(state.cand[i]);
        if (candidateCount < bestCount) {
          bestCount = candidateCount;
          bestIdx = i;
          if (candidateCount === 2) break;
        }
      }
    }
    if (bestIdx === -1) return state.val;

    let candidates = state.cand[bestIdx];
    while (candidates) {
      const bit = candidates & -candidates;
      candidates ^= bit;
      const digit = bitToDigit(bit);
      const next = cloneState(state);
      if (assign(ctx, next.cand, next.val, bestIdx, digit)) {
        const solution = search(next);
        if (solution) return solution;
        if (timedOut) return null;
      }
    }
    return null;
  };

  const solution = search(cloneState(startState));
  if (solution) return { status: "solution", val: solution };
  if (timedOut) return { status: "timeout" };
  return { status: "unsat" };
}

/**
 * Exact Provable-Only Solver:
 * Computes ONLY the cells that have the exact same digit across ALL valid
 * solutions. Never fills any cell where multiple solutions disagree.
 */
export function solveProvable(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  { totalTimeMs = 4500 }: SolveProvableOptions = {},
): SolveProvableResult {
  const conflicts = findConflicts(puzzle, board);
  if (hasConflicts(conflicts)) {
    return {
      status: "conflict",
      message: `Cannot solve: current board has conflicts (${conflicts.messages[0] || "rule violation"}).`,
      conflicts,
      solvedCells: [],
      ambiguousCount: 0,
      unique: false,
    };
  }

  const ctx = buildContext(puzzle);
  const root = initState(ctx, board);
  if (!root || !propagate(ctx, root)) {
    return {
      status: "unsolvable",
      message: "No valid solution exists from the current board state.",
      solvedCells: [],
      ambiguousCount: 0,
      unique: false,
    };
  }

  const deadlineMs = nowMs() + totalTimeMs;
  const emptyAtStart: number[] = [];
  for (let i = 0; i < ctx.cellCount; i++) {
    if (!board[i]) emptyAtStart.push(i);
  }
  if (emptyAtStart.length === 0) {
    return {
      status: "already_solved",
      message: "The puzzle is already completely solved!",
      solvedCells: [],
      ambiguousCount: 0,
      unique: true,
    };
  }

  const verifiedForced = new Uint8Array(ctx.cellCount);
  for (const idx of emptyAtStart) {
    if (root.val[idx] !== 0) {
      verifiedForced[idx] = 1;
    }
  }

  const first = findOneSolution(
    ctx,
    root,
    FIRST_SOLUTION_NODE_BUDGET,
    deadlineMs,
  );
  if (first.status === "unsat") {
    return {
      status: "unsolvable",
      message: "No valid solution exists from the current board state.",
      solvedCells: [],
      ambiguousCount: 0,
      unique: false,
    };
  }
  if (first.status === "timeout") {
    const propCells: SolvedCell[] = [];
    const uncheckedCells: number[] = [];
    for (const idx of emptyAtStart) {
      if (verifiedForced[idx]) {
        propCells.push({ idx, digit: root.val[idx] });
      } else {
        uncheckedCells.push(idx);
      }
    }
    return {
      status: "ok",
      solvedCells: propCells,
      ambiguousCells: [],
      ambiguousCount: 0,
      uncheckedCells,
      uncheckedCount: uncheckedCells.length,
      totalEmpty: emptyAtStart.length,
      timedOut: true,
      unique: false,
      message:
        propCells.length > 0
          ? `Filled ${propCells.length} provable cell(s); search budget reached before checking the rest.`
          : "Search budget reached — puzzle may be heavily under-constrained or extremely hard.",
    };
  }

  const firstSolution = first.val;
  const candidateForced = new Uint8Array(ctx.cellCount);
  const provenAmbiguous = new Uint8Array(ctx.cellCount);
  for (const idx of emptyAtStart) {
    if (!verifiedForced[idx]) candidateForced[idx] = 1;
  }

  // Test the most constrained cells first: they refute fastest if forced, and
  // if an alternative witness exists it eliminates many ambiguous cells at once.
  const toCheck = emptyAtStart
    .filter((idx) => !verifiedForced[idx])
    .sort((a, b) => countBits(root.cand[a]) - countBits(root.cand[b]));

  let timedOut = false;
  let witnessCount = 1;

  for (const idx of toCheck) {
    if (!candidateForced[idx]) continue;
    if (nowMs() > deadlineMs) {
      timedOut = true;
      break;
    }

    const altState = cloneState(root);
    altState.cand[idx] &= ~(1 << (firstSolution[idx] - 1));
    if (altState.cand[idx] === 0) {
      verifiedForced[idx] = 1;
      continue;
    }

    const res = findOneSolution(
      ctx,
      altState,
      ALT_SOLUTION_NODE_BUDGET,
      deadlineMs,
    );
    if (res.status === "unsat") {
      verifiedForced[idx] = 1;
      // Since idx is proven to hold firstSolution[idx] in every valid solution,
      // tightening root speeds up subsequent refutation checks.
      assign(ctx, root.cand, root.val, idx, firstSolution[idx]);
      propagate(ctx, root);
    } else if (res.status === "solution") {
      witnessCount++;
      const altSolution = res.val;
      // Witness pruning: every cell that differs between two valid solutions is
      // immediately proven ambiguous and skipped in future iterations.
      for (let j = 0; j < ctx.cellCount; j++) {
        if (altSolution[j] !== firstSolution[j]) {
          candidateForced[j] = 0;
          provenAmbiguous[j] = 1;
        }
      }
    } else {
      timedOut = true;
      candidateForced[idx] = 0;
    }
  }

  const solvedCells: SolvedCell[] = [];
  const ambiguousCells: number[] = [];
  const uncheckedCells: number[] = [];
  for (const idx of emptyAtStart) {
    if (verifiedForced[idx]) {
      solvedCells.push({ idx, digit: firstSolution[idx] });
    } else if (provenAmbiguous[idx]) {
      ambiguousCells.push(idx);
    } else {
      uncheckedCells.push(idx);
    }
  }

  return {
    status: "ok",
    solvedCells,
    ambiguousCells,
    ambiguousCount: ambiguousCells.length,
    uncheckedCells,
    uncheckedCount: uncheckedCells.length,
    totalEmpty: emptyAtStart.length,
    timedOut,
    unique: ambiguousCells.length === 0 && !timedOut,
    witnessCount,
  };
}
