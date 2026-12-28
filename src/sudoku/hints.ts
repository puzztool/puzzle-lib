/**
 * Human-readable Next Move / Hint Engine.
 * Finds and explains the simplest logically deducible placement from the
 * current board, or reports conflicts / unsolvability / multi-solution
 * ambiguity.
 */

import { findConflicts } from "./conflicts.js";
import { buildContext, cloneState, initState, lowestDigit } from "./context.js";
import type {
  ConstrainedEdge,
  ReasonLogEntry,
  SolverContext,
  SolverState,
  UnitInfo,
} from "./context.js";
import {
  cellName,
  countBits,
  getVisiblePeers,
  hasConflicts,
  isKropkiActive,
  isXvActive,
  maskToDigits,
} from "./model.js";
import { VARIANT_PROPAGATORS, propagate } from "./propagators.js";
import { solveProvable } from "./solver.js";
import type { HintResult, SudokuPuzzle } from "./types.js";

interface HiddenSingleMatch {
  unit: UnitInfo;
  target: number;
  digit: number;
}

interface EliminationRecord {
  id: number;
  text: string;
  cells: number[];
  affectedCells: Set<number>;
  prereqs: Set<number>;
}

interface EdgeConstraintPart {
  kind:
    | "kropkiB"
    | "kropkiW"
    | "xvX"
    | "xvV"
    | "fullKropki"
    | "fullXv"
    | "nonConsecutive";
  shortLabel: string;
  detailLabel: string;
}

function getActiveEdgeConstraints(edge: ConstrainedEdge): EdgeConstraintPart[] {
  const parts: EdgeConstraintPart[] = [];
  if (edge.kropkiMark === "B") {
    parts.push({
      kind: "kropkiB",
      shortLabel: "the black Kropki dot",
      detailLabel: "the black Kropki dot (1:2 ratio)",
    });
  } else if (edge.kropkiMark === "W") {
    parts.push({
      kind: "kropkiW",
      shortLabel: "the white Kropki dot",
      detailLabel: "the white Kropki dot (consecutive digits)",
    });
  } else if (edge.isFullKropki) {
    parts.push({
      kind: "fullKropki",
      shortLabel: "Full Kropki",
      detailLabel: "Full Kropki (no dot: cannot be consecutive or 1:2)",
    });
  }

  if (edge.xvMark === "X") {
    parts.push({
      kind: "xvX",
      shortLabel: "the X (sum 10)",
      detailLabel: "the X (sum 10)",
    });
  } else if (edge.xvMark === "V") {
    parts.push({
      kind: "xvV",
      shortLabel: "the V (sum 5)",
      detailLabel: "the V (sum 5)",
    });
  } else if (edge.isFullXv) {
    parts.push({
      kind: "fullXv",
      shortLabel: "Full XV",
      detailLabel: "Full XV (no X/V: cannot sum to 5 or 10)",
    });
  }

  if (edge.nonConsecutive) {
    parts.push({
      kind: "nonConsecutive",
      shortLabel: "Nonconsecutive",
      detailLabel: "Nonconsecutive",
    });
  }
  return parts;
}

function findHiddenSingle(
  ctx: SolverContext,
  cand: Uint16Array,
  board: readonly number[],
  filterUnit?: (unit: UnitInfo) => boolean,
): HiddenSingleMatch | null {
  const { size, units } = ctx;
  for (const unit of units) {
    if (filterUnit && !filterUnit(unit)) continue;
    for (let digit = 1; digit <= size; digit++) {
      const bit = 1 << (digit - 1);
      let spot = -1;
      let count = 0;
      let alreadyPlaced = false;
      for (const idx of unit.cells) {
        if (board[idx] === digit) {
          alreadyPlaced = true;
          break;
        }
        if (!board[idx] && cand[idx] & bit) {
          spot = idx;
          count++;
          if (count > 1) break;
        }
      }
      if (!alreadyPlaced && count === 1) {
        return { unit, target: spot, digit };
      }
    }
  }
  return null;
}

function formatList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function collectContributingEntries(
  reasonLog: readonly ReasonLogEntry[],
  targetCell: number,
): ReasonLogEntry[] {
  const contributing: ReasonLogEntry[] = [];
  const watchedCells = new Set<number>([targetCell]);
  for (let i = reasonLog.length - 1; i >= 0; i--) {
    const item = reasonLog[i];
    if (!watchedCells.has(item.cell)) continue;
    contributing.push(item);
    for (const rel of item.related) watchedCells.add(rel);
  }
  contributing.reverse();
  return contributing;
}

function constraintIdentity(entry: ReasonLogEntry): unknown {
  switch (entry.kind) {
    case "edge":
      return entry.edge;
    case "quadruple":
      return entry.quad;
    case "cage":
      return entry.cage;
    case "arrow":
      return entry.arrow;
    case "sandwich":
      return entry.sandwich;
    default:
      return entry.related;
  }
}

function describeReasonEntry(
  entry: ReasonLogEntry,
  targetCell: number,
  board: readonly number[],
  size: number,
): string {
  const labelCell = (cellIdx: number): string => {
    const name = cellName(cellIdx, size);
    const val = board[cellIdx];
    return val ? `${name} (${val})` : name;
  };
  const lineSpan = (cells: readonly number[]): string =>
    `${cellName(cells[0], size)}–${cellName(cells[cells.length - 1], size)}`;

  if (entry.kind === "edge") {
    const edge = entry.edge;
    const first =
      edge.cellA === targetCell
        ? edge.cellB
        : edge.cellB === targetCell
          ? edge.cellA
          : edge.cellA;
    const second = first === edge.cellA ? edge.cellB : edge.cellA;
    const pair = `between ${labelCell(first)} and ${labelCell(second)}`;
    const parts = getActiveEdgeConstraints(edge);
    const desc =
      parts.length > 0
        ? formatList(parts.map((part) => part.shortLabel))
        : "the edge constraint";
    return `${desc} ${pair}`;
  }
  if (entry.kind === "thermo") {
    return `the thermometer ${lineSpan(entry.related)}`;
  }
  if (entry.kind === "palindrome") {
    return `the palindrome line ${lineSpan(entry.related)}`;
  }
  if (entry.kind === "parity") {
    return `the alternating parity line ${lineSpan(entry.related)}`;
  }
  if (entry.kind === "sameParity") {
    return `the parity line ${lineSpan(entry.related)}`;
  }
  if (entry.kind === "whisper") {
    return `the German Whispers line ${lineSpan(entry.related)}`;
  }
  if (entry.kind === "renban") {
    return `the Renban line ${lineSpan(entry.related)}`;
  }
  if (entry.kind === "modular") {
    return `the modular line ${lineSpan(entry.related)}`;
  }
  if (entry.kind === "quadruple") {
    return `Quadruple {${entry.quad.digits.join(", ")}}`;
  }
  if (entry.kind === "regionsum") {
    return `the region sum line ${lineSpan(entry.related)}`;
  }
  if (entry.kind === "tenline") {
    return `the 10-line ${lineSpan(entry.related)}`;
  }
  if (entry.kind === "cage") {
    return `Killer cage (sum ${entry.cage.sum})`;
  }
  if (entry.kind === "arrow") {
    return `the arrow from ${cellName(entry.arrow.circle, size)}`;
  }
  return `Sandwich clue (${entry.sandwich.label} = ${entry.sandwich.sum})`;
}

function buildVariantMoveHint(
  ctx: SolverContext,
  idx: number,
  digit: number,
  variantName: string,
  entries: readonly ReasonLogEntry[],
  board: readonly number[],
): HintResult {
  const size = ctx.size;
  const name = cellName(idx, size);
  let explanation = `By the ${variantName} constraint, ${name} can only be ${digit}.`;
  let technique = `${variantName} Deduction`;
  const highlightCells =
    entries.length > 0
      ? Array.from(new Set(entries.flatMap((item) => item.related)))
      : [idx];

  const uniqueEntries: ReasonLogEntry[] = [];
  const seenKeys = new Set<unknown>();
  for (const item of entries) {
    const key = constraintIdentity(item);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueEntries.push(item);
    }
  }

  if (uniqueEntries.length > 1) {
    const allSingleEdgeOf = (
      predicate: (kind: EdgeConstraintPart["kind"]) => boolean,
    ): boolean =>
      uniqueEntries.every((e) => {
        if (e.kind !== "edge") return false;
        const parts = getActiveEdgeConstraints(e.edge);
        return parts.length === 1 && predicate(parts[0].kind);
      });
    if (allSingleEdgeOf((kind) => kind === "kropkiW")) {
      technique = "White Kropki Dots";
    } else if (allSingleEdgeOf((kind) => kind === "kropkiB")) {
      technique = "Black Kropki Dots";
    } else if (allSingleEdgeOf((kind) => kind === "xvX" || kind === "xvV")) {
      technique = "XV Constraints";
    }
    const descriptions = uniqueEntries.map((item) =>
      describeReasonEntry(item, idx, board, size),
    );
    explanation = `Combining ${formatList(descriptions)} forces ${name} = ${digit}.`;
    return {
      type: "move",
      technique,
      title: `Place ${digit} in ${name}`,
      explanation,
      targetCell: idx,
      digit,
      highlightCells,
    };
  }

  const entry = uniqueEntries[0];
  if (entry) {
    if (entry.kind === "edge") {
      const edge = entry.edge;
      const other = edge.cellA === idx ? edge.cellB : edge.cellA;
      const otherVal = board[other];
      const otherName = cellName(other, size);
      const otherLabel = otherVal ? `${otherName} (${otherVal})` : otherName;
      const parts = getActiveEdgeConstraints(edge);
      if (parts.length === 1) {
        const only = parts[0];
        if (only.kind === "kropkiB") {
          technique = "Black Kropki Dot";
          explanation = otherVal
            ? `There is a black Kropki dot (1:2 ratio) between ${otherLabel} and ${name}, forcing ${name} = ${digit}.`
            : `The black Kropki dot (1:2 ratio) between ${otherName} and ${name} narrows ${name} to ${digit}.`;
        } else if (only.kind === "kropkiW") {
          technique = "White Kropki Dot";
          explanation = otherVal
            ? `There is a white Kropki dot (consecutive digits) between ${otherLabel} and ${name}, forcing ${name} = ${digit}.`
            : `The white Kropki dot (consecutive digits) between ${otherName} and ${name} narrows ${name} to ${digit}.`;
        } else if (only.kind === "xvX") {
          technique = "XV Constraint (X = 10)";
          explanation = otherVal
            ? `The X between ${otherLabel} and ${name} requires them to sum to 10, so ${name} must be ${digit}.`
            : `The X (sum 10) between ${otherName} and ${name} narrows ${name} to ${digit}.`;
        } else if (only.kind === "xvV") {
          technique = "XV Constraint (V = 5)";
          explanation = otherVal
            ? `The V between ${otherLabel} and ${name} requires them to sum to 5, so ${name} must be ${digit}.`
            : `The V (sum 5) between ${otherName} and ${name} narrows ${name} to ${digit}.`;
        } else if (only.kind === "nonConsecutive") {
          technique = "Nonconsecutive";
          explanation = `Under Nonconsecutive rules, ${name} cannot be consecutive with adjacent cell ${otherLabel}, leaving ${digit} as the only candidate.`;
        } else {
          technique = "Negative Edge Constraint";
          explanation = `Because of ${only.detailLabel} between ${otherLabel} and ${name}, ${name} is forced to ${digit}.`;
        }
      } else if (parts.length > 1) {
        const detailDesc = formatList(parts.map((part) => part.detailLabel));
        if (!edge.kropkiMark && !edge.xvMark) {
          technique = "Negative Edge Constraint";
          explanation = `Because of ${detailDesc} between ${otherLabel} and ${name}, ${name} is forced to ${digit}.`;
        } else {
          technique = "Combined Edge Constraints";
          explanation = otherVal
            ? `Combining ${detailDesc} between ${otherLabel} and ${name} forces ${name} = ${digit}.`
            : `Combining ${detailDesc} between ${otherName} and ${name} narrows ${name} to ${digit}.`;
        }
      }
    } else if (entry.kind === "thermo") {
      technique = "Thermometer Deduction";
      explanation = `Digits must strictly increase along the thermometer from bulb ${cellName(entry.related[0], size)} to tip ${cellName(entry.related[entry.related.length - 1], size)}, leaving ${digit} as the only valid digit for ${name}.`;
    } else if (entry.kind === "palindrome") {
      technique = "Palindrome Line";
      const partnerName = cellName(entry.partner, size);
      explanation = `Mirrored cells ${name} and ${partnerName} on the palindrome line must hold the same digit, forcing ${name} = ${digit}.`;
    } else if (entry.kind === "parity") {
      technique = "Alternating Parity Line";
      explanation = `Digits alternate odd and even along the yellow parity line, which restricts ${name} to ${digit}.`;
    } else if (entry.kind === "sameParity") {
      technique = "Parity Line";
      explanation = `All digits along the light brown parity line must have the same odd/even parity, which restricts ${name} to ${digit}.`;
    } else if (entry.kind === "whisper") {
      technique = "German Whispers";
      const directNeighbors = Array.from(
        new Set(
          entries
            .filter(
              (item): item is Extract<ReasonLogEntry, { kind: "whisper" }> =>
                item.kind === "whisper" && item.cell === idx,
            )
            .map((item) => cellName(item.neighbor, size)),
        ),
      );
      if (entries.some((item) => item.cell !== idx)) {
        explanation = `Adjacent digits on a green German Whispers line must differ by at least 5, forcing ${name} = ${digit}.`;
      } else {
        explanation = `Adjacent digits on a green German Whispers line must differ by at least 5; combined with ${formatList(directNeighbors)}, this forces ${name} = ${digit}.`;
      }
    } else if (entry.kind === "renban") {
      technique = "Renban Line";
      explanation = `The magenta Renban line must contain ${entry.related.length} consecutive non-repeating digits, leaving ${digit} as the only valid choice for ${name}.`;
    } else if (entry.kind === "modular") {
      technique = "Modular Line";
      explanation = `Every three consecutive cells on the blue modular line must contain one digit from each mod-3 group, forcing ${name} = ${digit}.`;
    } else if (entry.kind === "quadruple") {
      technique = `Quadruple {${entry.quad.digits.join(", ")}}`;
      explanation = `To place all required digits {${entry.quad.digits.join(", ")}} in the four cells around the quadruple circle, ${name} must be ${digit}.`;
    } else if (entry.kind === "regionsum") {
      technique = "Region Sum Line";
      explanation = `Box borders split the region sum line into equal-sum segments, which narrows ${name} to ${digit}.`;
    } else if (entry.kind === "tenline") {
      technique = "10-Line";
      explanation = `To partition the 10-line into contiguous segments each summing to 10, ${name} must be ${digit}.`;
    } else if (entry.kind === "cage") {
      technique = `Killer Cage (Sum ${entry.cage.sum})`;
      explanation = `To reach the Killer cage total of ${entry.cage.sum} using distinct digits, ${name} must be ${digit}.`;
    } else if (entry.kind === "arrow") {
      technique = "Arrow Sum Deduction";
      explanation = `To make the arrow circle ${cellName(entry.arrow.circle, size)} equal the sum of its shaft cells, ${name} must be ${digit}.`;
    } else if (entry.kind === "sandwich") {
      technique = `Sandwich Clue (${entry.sandwich.label} = ${entry.sandwich.sum})`;
      explanation = `To satisfy the sandwich sum of ${entry.sandwich.sum} between 1 and ${size} in ${entry.sandwich.label}, ${name} must be ${digit}.`;
    }
  }

  return {
    type: "move",
    technique,
    title: `Place ${digit} in ${name}`,
    explanation,
    targetCell: idx,
    digit,
    highlightCells,
  };
}

/**
 * Tries Locked Candidates (Pointing Pairs/Triples) and Naked Pairs to explain
 * an intermediate move. Checks after each elimination so the returned hint
 * cites the exact elimination responsible for the move rather than an
 * unrelated earlier one.
 */
function tryLockedAndPairs(
  ctx: SolverContext,
  baseState: SolverState,
  board: readonly number[],
  usedVariantPruning: boolean,
): HintResult | null {
  const { size, unitsObj } = ctx;
  const cand = baseState.cand.slice();
  const eliminations: EliminationRecord[] = [];
  // Track which elimination step removed each (cell, digit) candidate so we can
  // reconstruct both direct and pattern-establishing prerequisites.
  const eliminatedBy = new Int32Array(ctx.cellCount * size).fill(-1);
  const variantPrefix = usedVariantPruning
    ? "After applying the active variant constraints, "
    : "";
  const techniqueSuffix = usedVariantPruning ? " (with Variant Rules)" : "";

  const collectChain = (seedIds: Iterable<number>): EliminationRecord[] => {
    const included = new Set<number>();
    const stack = Array.from(seedIds);
    while (stack.length > 0) {
      const id = stack.pop()!;
      if (id < 0 || included.has(id)) continue;
      included.add(id);
      for (const dep of eliminations[id].prereqs) {
        if (!included.has(dep)) stack.push(dep);
      }
    }
    return Array.from(included)
      .sort((a, b) => a - b)
      .map((id) => eliminations[id]);
  };

  const checkImmediateResult = (
    record: EliminationRecord,
  ): HintResult | null => {
    for (const idx of record.affectedCells) {
      if (cand[idx] === 0) {
        const seeds = new Set<number>([record.id]);
        for (let d = 1; d <= size; d++) {
          const dep = eliminatedBy[idx * size + (d - 1)];
          if (dep !== -1) seeds.add(dep);
        }
        const reasons = collectChain(seeds);
        return {
          type: "unsolvable",
          title: "Contradiction Found",
          explanation: `${variantPrefix}${reasons.map((rec) => rec.text).join("; ")}, leaving ${cellName(idx, size)} with no legal candidates.`,
          targetCell: null,
          digit: null,
          highlightCells: Array.from(
            new Set([...reasons.flatMap((rec) => rec.cells), idx]),
          ),
        };
      }
      if (countBits(cand[idx]) === 1) {
        const digit = lowestDigit(cand[idx]);
        const seeds = new Set<number>([record.id]);
        for (let d = 1; d <= size; d++) {
          if (d === digit) continue;
          const dep = eliminatedBy[idx * size + (d - 1)];
          if (dep !== -1) seeds.add(dep);
        }
        const reasons = collectChain(seeds);
        return {
          type: "move",
          technique: `Locked Candidates / Naked Pair${techniqueSuffix}`,
          title: `Place ${digit} in ${cellName(idx, size)}`,
          explanation: `${variantPrefix}${reasons.map((rec) => rec.text).join("; ")}, which leaves ${digit} as the only candidate for ${cellName(idx, size)}.`,
          targetCell: idx,
          digit,
          highlightCells: Array.from(
            new Set(reasons.flatMap((rec) => rec.cells)),
          ),
        };
      }
    }

    const hidden = findHiddenSingle(ctx, cand, board, (unit) =>
      unit.cells.some((idx) => record.affectedCells.has(idx)),
    );
    if (hidden) {
      const { unit, target, digit } = hidden;
      const seeds = new Set<number>();
      for (const cellIdx of unit.cells) {
        if (cellIdx === target) continue;
        const dep = eliminatedBy[cellIdx * size + (digit - 1)];
        if (dep !== -1) seeds.add(dep);
      }
      if (seeds.size === 0) seeds.add(record.id);
      const reasons = collectChain(seeds);
      return {
        type: "move",
        technique: `Locked Candidates / Naked Pair${techniqueSuffix}`,
        title: `Place ${digit} in ${cellName(target, size)}`,
        explanation: `${variantPrefix}${reasons.map((rec) => rec.text).join("; ")}, making ${cellName(target, size)} the only cell in ${unit.label} that can hold ${digit}.`,
        targetCell: target,
        digit,
        highlightCells: Array.from(
          new Set([...reasons.flatMap((rec) => rec.cells), ...unit.cells]),
        ),
      };
    }

    return null;
  };

  for (let boxIdx = 0; boxIdx < unitsObj.boxes.length; boxIdx++) {
    const boxCells = unitsObj.boxes[boxIdx];
    for (let digit = 1; digit <= size; digit++) {
      const bit = 1 << (digit - 1);
      const spots = boxCells.filter((idx) => !board[idx] && cand[idx] & bit);
      if (spots.length < 2) continue;

      const rows = new Set(spots.map((idx) => Math.floor(idx / size)));
      if (rows.size === 1) {
        const row = [...rows][0];
        const affectedCells = new Set<number>();
        for (const idx of unitsObj.rows[row]) {
          if (!boxCells.includes(idx) && !board[idx] && cand[idx] & bit) {
            cand[idx] &= ~bit;
            affectedCells.add(idx);
          }
        }
        if (affectedCells.size > 0) {
          const prereqs = new Set<number>();
          for (const boxCell of boxCells) {
            if (Math.floor(boxCell / size) === row) continue;
            const dep = eliminatedBy[boxCell * size + (digit - 1)];
            if (dep !== -1) prereqs.add(dep);
          }
          const id = eliminations.length;
          for (const idx of affectedCells) {
            eliminatedBy[idx * size + (digit - 1)] = id;
          }
          const record: EliminationRecord = {
            id,
            text: `In Box ${boxIdx + 1}, all candidates for ${digit} lie in Row ${row + 1} (Pointing), eliminating ${digit} from the rest of Row ${row + 1}`,
            cells: Array.from(new Set([...spots, ...unitsObj.rows[row]])),
            affectedCells,
            prereqs,
          };
          eliminations.push(record);
          const immediate = checkImmediateResult(record);
          if (immediate) return immediate;
        }
      }

      const cols = new Set(spots.map((idx) => idx % size));
      if (cols.size === 1) {
        const col = [...cols][0];
        const affectedCells = new Set<number>();
        for (const idx of unitsObj.cols[col]) {
          if (!boxCells.includes(idx) && !board[idx] && cand[idx] & bit) {
            cand[idx] &= ~bit;
            affectedCells.add(idx);
          }
        }
        if (affectedCells.size > 0) {
          const prereqs = new Set<number>();
          for (const boxCell of boxCells) {
            if (boxCell % size === col) continue;
            const dep = eliminatedBy[boxCell * size + (digit - 1)];
            if (dep !== -1) prereqs.add(dep);
          }
          const id = eliminations.length;
          for (const idx of affectedCells) {
            eliminatedBy[idx * size + (digit - 1)] = id;
          }
          const record: EliminationRecord = {
            id,
            text: `In Box ${boxIdx + 1}, all candidates for ${digit} lie in Column ${col + 1} (Pointing), eliminating ${digit} from the rest of Column ${col + 1}`,
            cells: Array.from(new Set([...spots, ...unitsObj.cols[col]])),
            affectedCells,
            prereqs,
          };
          eliminations.push(record);
          const immediate = checkImmediateResult(record);
          if (immediate) return immediate;
        }
      }
    }
  }

  for (const unit of ctx.units) {
    const pairCells = unit.cells.filter(
      (idx) => !board[idx] && countBits(cand[idx]) === 2,
    );
    for (let i = 0; i < pairCells.length; i++) {
      for (let j = i + 1; j < pairCells.length; j++) {
        const mask = cand[pairCells[i]];
        if (mask === cand[pairCells[j]]) {
          const affectedCells = new Set<number>();
          const removedMasks = new Map<number, number>();
          for (const idx of unit.cells) {
            if (
              idx !== pairCells[i] &&
              idx !== pairCells[j] &&
              !board[idx] &&
              cand[idx] & mask
            ) {
              const removed = cand[idx] & mask;
              cand[idx] &= ~mask;
              affectedCells.add(idx);
              removedMasks.set(idx, removed);
            }
          }
          if (affectedCells.size > 0) {
            const prereqs = new Set<number>();
            for (const pairCell of [pairCells[i], pairCells[j]]) {
              for (let d = 1; d <= size; d++) {
                if (mask & (1 << (d - 1))) continue;
                const dep = eliminatedBy[pairCell * size + (d - 1)];
                if (dep !== -1) prereqs.add(dep);
              }
            }
            const id = eliminations.length;
            for (const [idx, removed] of removedMasks) {
              for (const d of maskToDigits(removed, size)) {
                eliminatedBy[idx * size + (d - 1)] = id;
              }
            }
            const pairDigits = maskToDigits(mask, size);
            const record: EliminationRecord = {
              id,
              text: `Cells ${cellName(pairCells[i], size)} and ${cellName(pairCells[j], size)} form a Naked Pair {${pairDigits.join(", ")}} in ${unit.label}`,
              cells: unit.cells,
              affectedCells,
              prereqs,
            };
            eliminations.push(record);
            const immediate = checkImmediateResult(record);
            if (immediate) return immediate;
          }
        }
      }
    }
  }

  return null;
}

export function getNextMove(
  puzzle: SudokuPuzzle,
  board: readonly number[],
): HintResult {
  const size = puzzle.size;
  const conflicts = findConflicts(puzzle, board);
  if (hasConflicts(conflicts)) {
    return {
      type: "conflict",
      title: "Board Conflict Detected",
      explanation:
        conflicts.messages.slice(0, 3).join(" • ") ||
        "Current board violates puzzle rules.",
      targetCell: null,
      digit: null,
      highlightCells: Array.from(conflicts.conflictCells),
    };
  }

  const emptyCells: number[] = [];
  for (let i = 0; i < size * size; i++) {
    if (!board[i]) emptyCells.push(i);
  }
  if (emptyCells.length === 0) {
    return {
      type: "solved",
      title: "Puzzle Solved!",
      explanation: "Every cell is filled and satisfies all active rules.",
      targetCell: null,
      digit: null,
      highlightCells: [],
    };
  }

  const ctx = buildContext(puzzle);
  const root = initState(ctx, board);
  if (!root) {
    return {
      type: "unsolvable",
      title: "No Valid Solution",
      explanation:
        "An empty cell already has zero legal candidates. Check your recent placements.",
      targetCell: null,
      digit: null,
      highlightCells: [],
    };
  }

  // Check full constraint propagation on a clone before returning early single
  // hints so we never suggest a move on a board whose variant rules already
  // contradict each other. Keep `root` untouched for technique attribution.
  const propState = cloneState(root);
  if (!propagate(ctx, propState)) {
    for (const check of VARIANT_PROPAGATORS) {
      const isolatedState = cloneState(root);
      if (check.fn(ctx, isolatedState.cand, null) < 0) {
        return {
          type: "unsolvable",
          title: "Contradiction Found",
          explanation: `Applying the ${check.name} rules produces a contradiction from the current board state.`,
          targetCell: null,
          digit: null,
          highlightCells: [],
        };
      }
    }
    return {
      type: "unsolvable",
      title: "No Valid Solution",
      explanation:
        "Propagating all puzzle constraints leads to a contradiction. Check your recent entries.",
      targetCell: null,
      digit: null,
      highlightCells: [],
    };
  }

  // Step 1: Pure peer Naked Single (before variant propagation)
  for (const idx of emptyCells) {
    const mask = root.cand[idx];
    if (countBits(mask) === 1) {
      const digit = lowestDigit(mask);
      const stdPeers = getVisiblePeers(puzzle, idx, {
        includeKnight: false,
        includeKing: false,
        includeCages: false,
        includeRenbans: false,
      });
      let stdMask = ctx.allMask;
      for (const peerIdx of stdPeers) {
        if (board[peerIdx]) stdMask &= ~(1 << (board[peerIdx] - 1));
      }
      const missingFromStd = stdMask & ~mask;
      const usedExtra = missingFromStd !== 0;
      const contributingPeers = ctx.peers[idx].filter(
        (peerIdx) => board[peerIdx] !== 0,
      );
      let ruleDetail = "its row, column, and box";
      if (usedExtra) {
        const parts = ["its row, column, and box"];
        const categoryEliminates = (
          peersToCheck: Iterable<number>,
        ): boolean => {
          for (const peerIdx of peersToCheck) {
            const val = board[peerIdx];
            if (val && missingFromStd & (1 << (val - 1))) return true;
          }
          return false;
        };
        if (puzzle.antiKnight) {
          const knightPeers = getVisiblePeers(puzzle, idx, {
            includeKnight: true,
            includeKing: false,
          });
          if (categoryEliminates(knightPeers)) {
            parts.push("knight's-move peers");
          }
        }
        if (puzzle.antiKing) {
          const kingPeers = getVisiblePeers(puzzle, idx, {
            includeKnight: false,
            includeKing: true,
          });
          if (categoryEliminates(kingPeers)) {
            parts.push("king's-move peers");
          }
        }
        const cagePeers = puzzle.cages
          .filter((cage) => cage.cells.includes(idx))
          .flatMap((cage) => cage.cells.filter((other) => other !== idx));
        if (cagePeers.length > 0 && categoryEliminates(cagePeers)) {
          parts.push("its Killer cage");
        }
        const renbanPeers = puzzle.renbans
          .filter((line) => line.includes(idx))
          .flatMap((line) => line.filter((other) => other !== idx));
        if (renbanPeers.length > 0 && categoryEliminates(renbanPeers)) {
          parts.push("its Renban line");
        }
        ruleDetail = parts.join(", ");
      }
      return {
        type: "move",
        technique: usedExtra ? "Naked Single (Variant Peers)" : "Naked Single",
        title: `Place ${digit} in ${cellName(idx, size)}`,
        explanation: `Every other digit (1–${size} except ${digit}) already appears in ${ruleDetail}, leaving ${digit} as the only possible value for ${cellName(idx, size)}.`,
        targetCell: idx,
        digit,
        highlightCells: contributingPeers,
      };
    }
  }

  // Step 2: Pure peer Hidden Single in Row, Column, or Box
  const pureHidden = findHiddenSingle(ctx, root.cand, board);
  if (pureHidden) {
    const { unit, target, digit } = pureHidden;
    return {
      type: "move",
      technique: `Hidden Single (${unit.label})`,
      title: `Place ${digit} in ${cellName(target, size)}`,
      explanation: `In ${unit.label}, ${cellName(target, size)} is the only remaining cell that can hold ${digit}; all other empty cells in ${unit.label} see a ${digit}.`,
      targetCell: target,
      digit,
      highlightCells: unit.cells,
    };
  }

  // Step 3: Isolated single-variant constraint deduction.
  // Run each propagator on an independent clone of `root` so explanations never
  // misattribute eliminations made by an earlier variant in the list.
  for (const check of VARIANT_PROPAGATORS) {
    const isolatedState = cloneState(root);
    const reasonLog: ReasonLogEntry[] = [];
    const res = check.fn(ctx, isolatedState.cand, reasonLog);
    if (res < 0) {
      return {
        type: "unsolvable",
        title: "Contradiction Found",
        explanation: `Applying the ${check.name} rules produces a contradiction from the current board state.`,
        targetCell: null,
        digit: null,
        highlightCells: [],
      };
    }
    if (res === 0) continue;

    for (const idx of emptyCells) {
      if (countBits(isolatedState.cand[idx]) === 1) {
        const digit = lowestDigit(isolatedState.cand[idx]);
        const entries = collectContributingEntries(reasonLog, idx);
        return buildVariantMoveHint(
          ctx,
          idx,
          digit,
          check.name,
          entries,
          board,
        );
      }
    }

    const hiddenAfterVariant = findHiddenSingle(ctx, isolatedState.cand, board);
    if (hiddenAfterVariant) {
      const { unit, target, digit } = hiddenAfterVariant;
      const relatedSet = new Set<number>(unit.cells);
      for (const entry of reasonLog) {
        if (unit.cells.includes(entry.cell) && entry.related) {
          entry.related.forEach((cellIdx) => relatedSet.add(cellIdx));
        }
      }
      return {
        type: "move",
        technique: `${check.name} + Hidden Single`,
        title: `Place ${digit} in ${cellName(target, size)}`,
        explanation: `After restricting candidates with ${check.name} rules, ${cellName(target, size)} becomes the only cell in ${unit.label} that can contain ${digit}.`,
        targetCell: target,
        digit,
        highlightCells: Array.from(relatedSet),
      };
    }
  }

  // Build a single-pass cumulative variant state to measure remaining candidate
  // counts before chained deductions / locked-candidate checks.
  const variantState = cloneState(root);
  let variantChanged = false;
  for (const check of VARIANT_PROPAGATORS) {
    const res = check.fn(ctx, variantState.cand, null);
    if (res < 0) {
      return {
        type: "unsolvable",
        title: "No Valid Solution",
        explanation:
          "Combining the active variant rules produces a contradiction from the current board state.",
        targetCell: null,
        digit: null,
        highlightCells: [],
      };
    }
    if (res > 0) variantChanged = true;
  }

  // Step 4: Full iterated constraint propagation (chained deductions),
  // reusing `propState` computed during the upfront consistency check.
  const propDetermined = emptyCells
    .filter((idx) => propState.val[idx] !== 0)
    .sort(
      (a, b) =>
        countBits(variantState.cand[a]) - countBits(variantState.cand[b]),
    );

  if (propDetermined.length > 0) {
    const target = propDetermined[0];
    const digit = propState.val[target];
    const candsBefore = maskToDigits(variantState.cand[target], size);
    const activeRules: string[] = [];
    if (ctx.thermos.length) activeRules.push("Thermometer");
    if (ctx.palindromes.length) activeRules.push("Palindrome");
    if (ctx.parityLines.length) activeRules.push("Alternating Parity");
    if (ctx.sameParityLines.length) activeRules.push("Parity Line");
    if (ctx.germanWhispers.length) activeRules.push("German Whispers");
    if (ctx.renbans.length) activeRules.push("Renban");
    if (ctx.modularLines.length) activeRules.push("Modular");
    if (ctx.regionSumLines.length) activeRules.push("Region Sum");
    if (ctx.tenLines.length) activeRules.push("10-Line");
    if (ctx.quadruples.length) activeRules.push("Quadruple");
    if (ctx.sumCages.length) activeRules.push("Killer");
    if (ctx.arrows.length) activeRules.push("Arrow");
    if (ctx.constrainedEdges.length) {
      if (puzzle.nonConsecutive) activeRules.push("Nonconsecutive");
      if (isKropkiActive(puzzle)) activeRules.push("Kropki");
      if (isXvActive(puzzle)) activeRules.push("XV");
    }
    if (ctx.sandwiches.length) activeRules.push("Sandwich");
    if (puzzle.antiKnight) activeRules.push("Anti-Knight");
    if (puzzle.antiKing) activeRules.push("Anti-King");
    const rulesStr =
      activeRules.length > 0
        ? activeRules.join(", ") + " and standard Sudoku"
        : "standard Sudoku";

    const filledPeers = ctx.peers[target].filter(
      (peerIdx) => board[peerIdx] !== 0,
    );
    return {
      type: "move",
      technique: "Chained Constraint Deduction",
      title: `Place ${digit} in ${cellName(target, size)}`,
      explanation: `Combining ${rulesStr} constraints eliminates the remaining alternatives (${candsBefore.filter((d) => d !== digit).join(", ") || "other digits"}) through cascading eliminations, forcing ${cellName(target, size)} = ${digit}.`,
      targetCell: target,
      digit,
      highlightCells: filledPeers.length > 0 ? filledPeers : [target],
    };
  }

  // Step 5: Locked Candidates (Pointing Pairs/Triples) + Naked Pairs.
  // Try pure standard-Sudoku candidates first so explanations don't silently
  // rely on variant eliminations unless variants were actually required.
  const pureAdvancedHint = tryLockedAndPairs(ctx, root, board, false);
  if (pureAdvancedHint) return pureAdvancedHint;

  if (variantChanged) {
    const variantAdvancedHint = tryLockedAndPairs(
      ctx,
      variantState,
      board,
      true,
    );
    if (variantAdvancedHint) return variantAdvancedHint;
  }

  // Step 6: Exact logical proof via refutation
  const exact = solveProvable(puzzle, board, { totalTimeMs: 3000 });
  if (exact.status === "unsolvable") {
    return {
      type: "unsolvable",
      title: "No Valid Solution",
      explanation:
        "No valid completion exists from the current board state. An earlier placement may be incorrect.",
      targetCell: null,
      digit: null,
      highlightCells: [],
    };
  }
  if (!exact.solvedCells || exact.solvedCells.length === 0) {
    return {
      type: "ambiguous",
      title: "No Provable Move",
      explanation: exact.timedOut
        ? "Could not prove a forced cell within the search limit."
        : "Multiple valid solutions exist for every remaining empty cell, so no further move can be logically proven.",
      targetCell: null,
      digit: null,
      highlightCells: [],
    };
  }

  const best = exact.solvedCells
    .slice()
    .sort(
      (a, b) =>
        countBits(variantState.cand[a.idx]) -
        countBits(variantState.cand[b.idx]),
    )[0];
  const remaining = maskToDigits(variantState.cand[best.idx], size);
  const others = remaining.filter((d) => d !== best.digit);

  return {
    type: "move",
    technique: "Logical Proof (Contradiction)",
    title: `Place ${best.digit} in ${cellName(best.idx, size)}`,
    explanation: `Cell ${cellName(best.idx, size)} has candidates {${remaining.join(", ")}}. Assuming ${cellName(best.idx, size)} is ${others.join(" or ")} leads to a contradiction under the puzzle's rules, proving ${cellName(best.idx, size)} must be ${best.digit}.`,
    targetCell: best.idx,
    digit: best.digit,
    highlightCells: [best.idx],
  };
}
