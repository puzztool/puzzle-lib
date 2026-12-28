import { MOD3_PERMS } from "./model.js";
import {
  EXACT_TUPLE_MAX_STEPS,
  allDiffBijectionSupport,
  assign,
  bitToDigit,
  highestDigit,
  lowestDigit,
} from "./context.js";
import type {
  PropagationResult,
  ReasonLogEntry,
  SolverContext,
  SolverState,
} from "./context.js";

/**
 * Shared interval-bounds fallback for large cages or region-sum segments whose
 * exact tuple enumeration exceeds the step/length cap.
 */
function pruneBySumBounds(
  cells: readonly number[],
  size: number,
  minTarget: number,
  maxTarget: number,
  cand: Uint16Array,
  onPruned?: (cellIdx: number) => void,
  weights?: readonly number[],
): PropagationResult {
  const len = cells.length;
  const mins = new Int32Array(len);
  const maxs = new Int32Array(len);
  let totalMin = 0;
  let totalMax = 0;
  for (let k = 0; k < len; k++) {
    const minDigit = lowestDigit(cand[cells[k]]);
    const maxDigit = highestDigit(cand[cells[k]]);
    if (minDigit === 0) return -1;
    const weight = weights ? weights[k] : 1;
    mins[k] = minDigit * weight;
    maxs[k] = maxDigit * weight;
    totalMin += mins[k];
    totalMax += maxs[k];
  }
  if (totalMin > maxTarget || totalMax < minTarget) return -1;

  let changed: PropagationResult = 0;
  for (let k = 0; k < len; k++) {
    const weight = weights ? weights[k] : 1;
    const minAllow = Math.ceil((minTarget - (totalMax - maxs[k])) / weight);
    const maxAllow = Math.floor((maxTarget - (totalMin - mins[k])) / weight);
    let mask = 0;
    for (
      let digit = Math.max(1, minAllow);
      digit <= Math.min(size, maxAllow);
      digit++
    ) {
      mask |= 1 << (digit - 1);
    }
    const before = cand[cells[k]];
    const after = before & mask;
    if (after === 0) return -1;
    if (after !== before) {
      cand[cells[k]] = after;
      changed = 1;
      onPruned?.(cells[k]);
    }
  }
  return changed;
}

export function propagateThermos(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, thermos } = ctx;
  for (let t = 0; t < thermos.length; t++) {
    const thermo = thermos[t];
    for (let i = 1; i < thermo.length; i++) {
      const prevMin = lowestDigit(cand[thermo[i - 1]]);
      if (prevMin === 0) return -1;
      const forbid = prevMin >= size ? ctx.allMask : (1 << prevMin) - 1;
      const before = cand[thermo[i]];
      const after = before & ~forbid;
      if (after === 0) return -1;
      if (after !== before) {
        cand[thermo[i]] = after;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "thermo", cell: thermo[i], related: thermo });
        }
      }
    }
    for (let i = thermo.length - 2; i >= 0; i--) {
      const nextMax = highestDigit(cand[thermo[i + 1]]);
      if (nextMax === 0) return -1;
      const keep = nextMax <= 1 ? 0 : (1 << (nextMax - 1)) - 1;
      const before = cand[thermo[i]];
      const after = before & keep;
      if (after === 0) return -1;
      if (after !== before) {
        cand[thermo[i]] = after;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "thermo", cell: thermo[i], related: thermo });
        }
      }
    }
  }
  return changed;
}

export function propagateEdges(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, constrainedEdges } = ctx;
  for (let i = 0; i < constrainedEdges.length; i++) {
    const edge = constrainedEdges[i];
    const candA = cand[edge.cellA];
    const candB = cand[edge.cellB];
    let allowB = 0;
    for (let digit = 1; digit <= size; digit++) {
      if (candA & (1 << (digit - 1))) allowB |= edge.compat[digit];
    }
    const newB = candB & allowB;
    if (newB === 0) return -1;
    if (newB !== candB) {
      cand[edge.cellB] = newB;
      changed = 1;
      if (reasonLog) {
        reasonLog.push({
          kind: "edge",
          cell: edge.cellB,
          edge,
          related: [edge.cellA, edge.cellB],
        });
      }
    }

    let allowA = 0;
    for (let digit = 1; digit <= size; digit++) {
      if (newB & (1 << (digit - 1))) allowA |= edge.compat[digit];
    }
    const newA = candA & allowA;
    if (newA === 0) return -1;
    if (newA !== candA) {
      cand[edge.cellA] = newA;
      changed = 1;
      if (reasonLog) {
        reasonLog.push({
          kind: "edge",
          cell: edge.cellA,
          edge,
          related: [edge.cellA, edge.cellB],
        });
      }
    }
  }
  return changed;
}

export function propagatePalindromes(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { palindromes } = ctx;
  for (let pi = 0; pi < palindromes.length; pi++) {
    const line = palindromes[pi];
    const len = line.length;
    for (let i = 0; i < len >> 1; i++) {
      const cellA = line[i];
      const cellB = line[len - 1 - i];
      const common = cand[cellA] & cand[cellB];
      if (common === 0) return -1;
      if (cand[cellA] !== common) {
        cand[cellA] = common;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({
            kind: "palindrome",
            cell: cellA,
            partner: cellB,
            related: line,
          });
        }
      }
      if (cand[cellB] !== common) {
        cand[cellB] = common;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({
            kind: "palindrome",
            cell: cellB,
            partner: cellA,
            related: line,
          });
        }
      }
    }
  }
  return changed;
}

export function propagateParityLines(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { parityLines, oddMask, evenMask } = ctx;
  for (let li = 0; li < parityLines.length; li++) {
    const line = parityLines[li];
    let startsOddOk = true;
    let startsEvenOk = true;
    for (let i = 0; i < line.length; i++) {
      const cellMask = cand[line[i]];
      const oddPatternMask = (i & 1) === 0 ? oddMask : evenMask;
      const evenPatternMask = (i & 1) === 0 ? evenMask : oddMask;
      if ((cellMask & oddPatternMask) === 0) startsOddOk = false;
      if ((cellMask & evenPatternMask) === 0) startsEvenOk = false;
      if (!startsOddOk && !startsEvenOk) return -1;
    }
    if (startsOddOk && startsEvenOk) continue;
    for (let i = 0; i < line.length; i++) {
      const allow = startsOddOk
        ? (i & 1) === 0
          ? oddMask
          : evenMask
        : (i & 1) === 0
          ? evenMask
          : oddMask;
      const before = cand[line[i]];
      const after = before & allow;
      if (after === 0) return -1;
      if (after !== before) {
        cand[line[i]] = after;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "parity", cell: line[i], related: line });
        }
      }
    }
  }
  return changed;
}

export function propagateSameParityLines(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { sameParityLines, oddMask, evenMask } = ctx;
  for (let li = 0; li < sameParityLines.length; li++) {
    const line = sameParityLines[li];
    let allOddOk = true;
    let allEvenOk = true;
    for (let i = 0; i < line.length; i++) {
      const cellMask = cand[line[i]];
      if ((cellMask & oddMask) === 0) allOddOk = false;
      if ((cellMask & evenMask) === 0) allEvenOk = false;
      if (!allOddOk && !allEvenOk) return -1;
    }
    if (allOddOk && allEvenOk) continue;
    const allow = allOddOk ? oddMask : evenMask;
    for (let i = 0; i < line.length; i++) {
      const before = cand[line[i]];
      const after = before & allow;
      if (after === 0) return -1;
      if (after !== before) {
        cand[line[i]] = after;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "sameParity", cell: line[i], related: line });
        }
      }
    }
  }
  return changed;
}

export function propagateGermanWhispers(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, germanWhispers, gwCompat } = ctx;

  const pruneNeighbor = (
    sourceCell: number,
    targetCell: number,
    line: number[],
  ): PropagationResult => {
    const sourceMask = cand[sourceCell];
    let allowTarget = 0;
    for (let digit = 1; digit <= size; digit++) {
      if (sourceMask & (1 << (digit - 1))) allowTarget |= gwCompat[digit];
    }
    const newTarget = cand[targetCell] & allowTarget;
    if (newTarget === 0) return -1;
    if (newTarget !== cand[targetCell]) {
      cand[targetCell] = newTarget;
      if (reasonLog) {
        reasonLog.push({
          kind: "whisper",
          cell: targetCell,
          neighbor: sourceCell,
          related: line,
        });
      }
      return 1;
    }
    return 0;
  };

  for (let li = 0; li < germanWhispers.length; li++) {
    const line = germanWhispers[li];
    for (let i = 0; i < line.length - 1; i++) {
      const res = pruneNeighbor(line[i], line[i + 1], line);
      if (res < 0) return -1;
      if (res > 0) changed = 1;
    }
    for (let i = line.length - 1; i >= 1; i--) {
      const res = pruneNeighbor(line[i], line[i - 1], line);
      if (res < 0) return -1;
      if (res > 0) changed = 1;
    }
  }
  return changed;
}

export function propagateRenbans(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, renbans } = ctx;
  for (let ri = 0; ri < renbans.length; ri++) {
    const line = renbans[ri];
    const len = line.length;
    if (len > size) return -1;

    const cellMasks = new Uint16Array(len);
    for (let i = 0; i < len; i++) cellMasks[i] = cand[line[i]];

    const supported = new Uint16Array(len);
    let anyWindow = false;

    for (let lowDigit = 1; lowDigit <= size - len + 1; lowDigit++) {
      const windowMask = ((1 << len) - 1) << (lowDigit - 1);
      if (allDiffBijectionSupport(cellMasks, windowMask, supported)) {
        anyWindow = true;
      }
    }

    if (!anyWindow) return -1;
    for (let i = 0; i < len; i++) {
      const before = cand[line[i]];
      const after = before & supported[i];
      if (after === 0) return -1;
      if (after !== before) {
        cand[line[i]] = after;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "renban", cell: line[i], related: line });
        }
      }
    }
  }
  return changed;
}

export function propagateModularLines(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { modularLines, modMasks } = ctx;
  for (let mi = 0; mi < modularLines.length; mi++) {
    const line = modularLines[mi];
    const slotAllow = [0, 0, 0];
    let anyValid = false;

    for (let pi = 0; pi < MOD3_PERMS.length; pi++) {
      const perm = MOD3_PERMS[pi];
      let ok = true;
      for (let i = 0; i < line.length; i++) {
        if ((cand[line[i]] & modMasks[perm[i % 3]]) === 0) {
          ok = false;
          break;
        }
      }
      if (ok) {
        anyValid = true;
        slotAllow[0] |= modMasks[perm[0]];
        slotAllow[1] |= modMasks[perm[1]];
        slotAllow[2] |= modMasks[perm[2]];
      }
    }

    if (!anyValid) return -1;
    for (let i = 0; i < line.length; i++) {
      const before = cand[line[i]];
      const after = before & slotAllow[i % 3];
      if (after === 0) return -1;
      if (after !== before) {
        cand[line[i]] = after;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "modular", cell: line[i], related: line });
        }
      }
    }
  }
  return changed;
}

export function propagateQuadruples(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, quadruples } = ctx;

  for (let qi = 0; qi < quadruples.length; qi++) {
    const quad = quadruples[qi];
    const cells = quad.cells;

    // Fast path for single-digit quadruples: avoids 4-cell DFS when we only
    // need to check whether the required digit has 0 or 1 valid slots left.
    if (quad.totalReq === 1) {
      const digit = quad.digits[0];
      const bit = 1 << (digit - 1);
      let spot = -1;
      let count = 0;
      for (let slot = 0; slot < 4; slot++) {
        if (cand[cells[slot]] & bit) {
          spot = cells[slot];
          count++;
        }
      }
      if (count === 0) return -1;
      if (count === 1 && cand[spot] !== bit) {
        cand[spot] = bit;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({
            kind: "quadruple",
            cell: spot,
            quad,
            related: cells,
          });
        }
      }
      continue;
    }

    const cellCands = [
      cand[cells[0]],
      cand[cells[1]],
      cand[cells[2]],
      cand[cells[3]],
    ];
    const supported = new Uint16Array(4);
    const chosen = new Uint8Array(4);
    const remCounts = quad.reqCounts.slice();
    let foundAny = false;

    const dfs = (pos: number, remNeeded: number): void => {
      if (pos === 4) {
        if (remNeeded === 0) {
          foundAny = true;
          for (let slot = 0; slot < 4; slot++) {
            supported[slot] |= 1 << (chosen[slot] - 1);
          }
        }
        return;
      }
      const slotsLeft = 4 - pos;
      if (remNeeded > slotsLeft) return;

      let candidates = cellCands[pos];
      const priorPeers = quad.priorPeers[pos];
      for (let j = 0; j < priorPeers.length; j++) {
        candidates &= ~(1 << (chosen[priorPeers[j]] - 1));
      }
      if (remNeeded === slotsLeft) {
        let needMask = 0;
        for (let digit = 1; digit <= size; digit++) {
          if (remCounts[digit] > 0) needMask |= 1 << (digit - 1);
        }
        candidates &= needMask;
      }

      while (candidates) {
        const bit = candidates & -candidates;
        candidates ^= bit;
        const digit = bitToDigit(bit);
        chosen[pos] = digit;
        if (remCounts[digit] > 0) {
          remCounts[digit]--;
          dfs(pos + 1, remNeeded - 1);
          remCounts[digit]++;
        } else {
          dfs(pos + 1, remNeeded);
        }
      }
    };

    dfs(0, quad.totalReq);
    if (!foundAny) return -1;

    for (let slot = 0; slot < 4; slot++) {
      const before = cand[cells[slot]];
      const after = before & supported[slot];
      if (after === 0) return -1;
      if (after !== before) {
        cand[cells[slot]] = after;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({
            kind: "quadruple",
            cell: cells[slot],
            quad,
            related: cells,
          });
        }
      }
    }
  }
  return changed;
}

export function propagateRegionSumLines(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, regionSumLines } = ctx;

  for (let ri = 0; ri < regionSumLines.length; ri++) {
    const { line, segments } = regionSumLines[ri];
    const segCount = segments.length;

    let globalLo = 0;
    let globalHi = Infinity;
    for (let segIdx = 0; segIdx < segCount; segIdx++) {
      const { cells, weights } = segments[segIdx];
      let lo = 0;
      let hi = 0;
      for (let k = 0; k < cells.length; k++) {
        const minDigit = lowestDigit(cand[cells[k]]);
        const maxDigit = highestDigit(cand[cells[k]]);
        if (minDigit === 0) return -1;
        lo += minDigit * weights[k];
        hi += maxDigit * weights[k];
      }
      if (lo > globalLo) globalLo = lo;
      if (hi < globalHi) globalHi = hi;
    }
    if (globalLo > globalHi) return -1;

    const segMaps: Array<Map<number, Uint16Array> | null> = [];
    let commonSums: Set<number> | null = null;

    for (let segIdx = 0; segIdx < segCount; segIdx++) {
      const { cells, weights } = segments[segIdx];
      const len = cells.length;
      // Skip exact tuple enumeration for >6-cell box segments (up to 9! / 2
      // permutations) and fall back to sum-bounds pruning below.
      if (len > 6) {
        segMaps.push(null);
        continue;
      }

      const cellCands = cells.map((idx) => cand[idx]);
      const suffixMin = new Int32Array(len + 1);
      const suffixMax = new Int32Array(len + 1);
      for (let k = len - 1; k >= 0; k--) {
        suffixMin[k] =
          suffixMin[k + 1] + lowestDigit(cellCands[k]) * weights[k];
        suffixMax[k] =
          suffixMax[k + 1] + highestDigit(cellCands[k]) * weights[k];
      }

      const sumMap = new Map<number, Uint16Array>();
      const chosen = new Uint8Array(len);
      let steps = 0;

      const dfs = (pos: number, usedMask: number, sum: number): void => {
        if (++steps > EXACT_TUPLE_MAX_STEPS) return;
        if (pos === len) {
          if (
            sum >= globalLo &&
            sum <= globalHi &&
            (commonSums === null || commonSums.has(sum))
          ) {
            let supported = sumMap.get(sum);
            if (!supported) {
              supported = new Uint16Array(len);
              sumMap.set(sum, supported);
            }
            for (let k = 0; k < len; k++) {
              supported[k] |= 1 << (chosen[k] - 1);
            }
          }
          return;
        }
        if (
          sum + suffixMin[pos] > globalHi ||
          sum + suffixMax[pos] < globalLo
        ) {
          return;
        }
        const weight = weights[pos];
        let candidates = cellCands[pos] & ~usedMask;
        while (candidates) {
          const bit = candidates & -candidates;
          candidates ^= bit;
          const digit = bitToDigit(bit);
          chosen[pos] = digit;
          dfs(pos + 1, usedMask | bit, sum + digit * weight);
          if (steps > EXACT_TUPLE_MAX_STEPS) return;
        }
      };

      dfs(0, 0, 0);
      if (steps <= EXACT_TUPLE_MAX_STEPS) {
        if (sumMap.size === 0) return -1;
        segMaps.push(sumMap);
        if (commonSums === null) {
          commonSums = new Set(sumMap.keys());
        } else {
          for (const sumVal of Array.from(commonSums)) {
            if (!sumMap.has(sumVal)) commonSums.delete(sumVal);
          }
        }
        if (commonSums.size === 0) return -1;
      } else {
        segMaps.push(null);
      }
    }

    if (commonSums !== null && commonSums.size > 0) {
      let commonLo = Infinity;
      let commonHi = -Infinity;
      for (const sumVal of commonSums) {
        if (sumVal < commonLo) commonLo = sumVal;
        if (sumVal > commonHi) commonHi = sumVal;
      }
      globalLo = Math.max(globalLo, commonLo);
      globalHi = Math.min(globalHi, commonHi);
      if (globalLo > globalHi) return -1;
    }

    for (let segIdx = 0; segIdx < segCount; segIdx++) {
      const { cells, weights } = segments[segIdx];
      const map = segMaps[segIdx];
      if (map && commonSums) {
        const supported = new Uint16Array(cells.length);
        for (const sumVal of commonSums) {
          const sumSupport = map.get(sumVal);
          if (!sumSupport) continue;
          for (let k = 0; k < cells.length; k++) supported[k] |= sumSupport[k];
        }
        for (let k = 0; k < cells.length; k++) {
          const before = cand[cells[k]];
          const after = before & supported[k];
          if (after === 0) return -1;
          if (after !== before) {
            cand[cells[k]] = after;
            changed = 1;
            if (reasonLog) {
              reasonLog.push({
                kind: "regionsum",
                cell: cells[k],
                related: line,
              });
            }
          }
        }
      } else {
        const boundsRes = pruneBySumBounds(
          cells,
          size,
          globalLo,
          globalHi,
          cand,
          reasonLog
            ? (cellIdx) =>
                reasonLog.push({
                  kind: "regionsum",
                  cell: cellIdx,
                  related: line,
                })
            : undefined,
          weights,
        );
        if (boundsRes < 0) return -1;
        if (boundsRes > 0) changed = 1;
      }
    }
  }
  return changed;
}

/**
 * Propagate 10-Lines via O(len * 10 * size) forward-backward DP over running
 * segment sums 0..9 (bit s set => running partial sum s is reachable).
 */
export function propagateTenLines(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, tenLines, peerSets } = ctx;

  for (let ti = 0; ti < tenLines.length; ti++) {
    const line = tenLines[ti];
    const len = line.length;

    // Special-case 2-cell 10-lines because unlike the general sum DP below,
    // checking both cells directly enforces peer distinctness (e.g., forbidding
    // 5+5 when the two cells see each other).
    if (len === 2) {
      const cellA = line[0];
      const cellB = line[1];
      const arePeers = peerSets[cellA].has(cellB);
      let supA = 0;
      let supB = 0;
      for (let digitA = 1; digitA <= size; digitA++) {
        if ((cand[cellA] & (1 << (digitA - 1))) === 0) continue;
        const digitB = 10 - digitA;
        if (digitB < 1 || digitB > size) continue;
        if (arePeers && digitA === digitB) continue;
        if (cand[cellB] & (1 << (digitB - 1))) {
          supA |= 1 << (digitA - 1);
          supB |= 1 << (digitB - 1);
        }
      }
      if (supA === 0 || supB === 0) return -1;
      if (cand[cellA] !== supA) {
        cand[cellA] = supA;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "tenline", cell: cellA, related: line });
        }
      }
      if (cand[cellB] !== supB) {
        cand[cellB] = supB;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "tenline", cell: cellB, related: line });
        }
      }
      continue;
    }

    const fwd = new Uint16Array(len + 1);
    fwd[0] = 1;
    for (let pos = 0; pos < len; pos++) {
      const prev = fwd[pos];
      if (prev === 0) return -1;
      const cellMask = cand[line[pos]];
      let next = 0;
      for (let digit = 1; digit <= size; digit++) {
        if ((cellMask & (1 << (digit - 1))) === 0) continue;
        const shifted = prev << digit;
        // Bits 0..9 (0x3ff) track sums < 10; bit 10 indicates a completed
        // segment summing to 10, which resets the running sum back to bit 0.
        next |= shifted & 0x3ff;
        if (shifted & (1 << 10)) next |= 1;
      }
      fwd[pos + 1] = next;
    }
    if ((fwd[len] & 1) === 0) return -1;

    const bwd = new Uint16Array(len + 1);
    bwd[len] = 1;
    for (let pos = len - 1; pos >= 0; pos--) {
      const next = bwd[pos + 1];
      const cellMask = cand[line[pos]];
      let cur = 0;
      for (let digit = 1; digit <= size; digit++) {
        if ((cellMask & (1 << (digit - 1))) === 0) continue;
        // Shifting right by `digit` maps every reachable post-sum t >= digit
        // back to pre-sum t - digit. If bit 0 is set in `next` (a segment may
        // finish here), pre-sum 10 - digit also reaches state 0 via sum 10.
        cur |= next >> digit;
        if (next & 1 && digit >= 1 && digit <= 10) {
          const prevSum = 10 - digit;
          if (prevSum >= 0 && prevSum < 10) cur |= 1 << prevSum;
        }
      }
      bwd[pos] = cur & 0x3ff;
    }
    if ((bwd[0] & 1) === 0) return -1;

    for (let pos = 0; pos < len; pos++) {
      const forwardMask = fwd[pos];
      const backwardMask = bwd[pos + 1];
      const before = cand[line[pos]];
      let supported = 0;
      for (let digit = 1; digit <= size; digit++) {
        const bit = 1 << (digit - 1);
        if ((before & bit) === 0) continue;
        const shifted = forwardMask << digit;
        if (
          (shifted & 0x3ff & backwardMask) !== 0 ||
          ((shifted & (1 << 10)) !== 0 && (backwardMask & 1) !== 0)
        ) {
          supported |= bit;
        }
      }
      if (supported === 0) return -1;
      if (supported !== before) {
        cand[line[pos]] = supported;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "tenline", cell: line[pos], related: line });
        }
      }
    }
  }
  return changed;
}

export function propagateCages(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, sumCages } = ctx;

  for (let ci = 0; ci < sumCages.length; ci++) {
    const cage = sumCages[ci];
    const cells = cage.cells;
    const target = cage.sum;
    const len = cells.length;

    // Exact distinct-tuple DFS stays fast up to 7 cells; 8–9 cell cages have
    // huge permutation trees and fall back to sum-bounds pruning below.
    if (len <= 7) {
      const supported = new Uint16Array(len);
      const cellCands = cells.map((cellIdx) => cand[cellIdx]);
      const suffixMin = new Int32Array(len + 1);
      const suffixMax = new Int32Array(len + 1);
      for (let k = len - 1; k >= 0; k--) {
        const minDigit = lowestDigit(cellCands[k]);
        const maxDigit = highestDigit(cellCands[k]);
        if (minDigit === 0) return -1;
        suffixMin[k] = suffixMin[k + 1] + minDigit;
        suffixMax[k] = suffixMax[k + 1] + maxDigit;
      }

      const chosen = new Uint8Array(len);
      let foundAny = false;
      let steps = 0;

      const dfs = (pos: number, usedMask: number, sum: number): void => {
        if (++steps > EXACT_TUPLE_MAX_STEPS) return;
        if (pos === len) {
          if (sum === target) {
            foundAny = true;
            for (let k = 0; k < len; k++) {
              supported[k] |= 1 << (chosen[k] - 1);
            }
          }
          return;
        }
        if (sum + suffixMin[pos] > target || sum + suffixMax[pos] < target) {
          return;
        }
        let candidates = cellCands[pos] & ~usedMask;
        while (candidates) {
          const bit = candidates & -candidates;
          candidates ^= bit;
          const digit = bitToDigit(bit);
          chosen[pos] = digit;
          dfs(pos + 1, usedMask | bit, sum + digit);
          if (steps > EXACT_TUPLE_MAX_STEPS) return;
        }
      };

      dfs(0, 0, 0);
      if (steps <= EXACT_TUPLE_MAX_STEPS) {
        if (!foundAny) return -1;
        for (let k = 0; k < len; k++) {
          const before = cand[cells[k]];
          const after = before & supported[k];
          if (after === 0) return -1;
          if (after !== before) {
            cand[cells[k]] = after;
            changed = 1;
            if (reasonLog) {
              reasonLog.push({
                kind: "cage",
                cell: cells[k],
                cage,
                related: cells,
              });
            }
          }
        }
        continue;
      }
    }

    const boundsRes = pruneBySumBounds(
      cells,
      size,
      target,
      target,
      cand,
      reasonLog
        ? (cellIdx) =>
            reasonLog.push({
              kind: "cage",
              cell: cellIdx,
              cage,
              related: cells,
            })
        : undefined,
    );
    if (boundsRes < 0) return -1;
    if (boundsRes > 0) changed = 1;
  }
  return changed;
}

export function propagateArrows(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, arrows } = ctx;

  for (let ai = 0; ai < arrows.length; ai++) {
    const arrow = arrows[ai];
    const circleIdx = arrow.circle;
    const shaft = arrow.shaft;
    const len = shaft.length;
    const circleMask = cand[circleIdx];
    const minCircle = lowestDigit(circleMask);
    const maxCircle = highestDigit(circleMask);
    if (minCircle === 0) return -1;

    const shaftCands = shaft.map((cellIdx) => cand[cellIdx]);
    const suffixMin = new Int32Array(len + 1);
    const suffixMax = new Int32Array(len + 1);
    for (let k = len - 1; k >= 0; k--) {
      const minDigit = lowestDigit(shaftCands[k]);
      const maxDigit = highestDigit(shaftCands[k]);
      if (minDigit === 0) return -1;
      suffixMin[k] = suffixMin[k + 1] + minDigit;
      suffixMax[k] = suffixMax[k + 1] + maxDigit;
    }

    const supportedShaft = new Uint16Array(len);
    let supportedCircle = 0;
    const chosen = new Uint8Array(len);
    let foundAny = false;
    let steps = 0;

    const dfs = (pos: number, sum: number): void => {
      if (++steps > EXACT_TUPLE_MAX_STEPS) return;
      if (pos === len) {
        if (sum >= 1 && sum <= size && circleMask & (1 << (sum - 1))) {
          for (let k = 0; k < len; k++) {
            if (arrow.shaftPeersCircle[k] && chosen[k] === sum) return;
          }
          foundAny = true;
          supportedCircle |= 1 << (sum - 1);
          for (let k = 0; k < len; k++) {
            supportedShaft[k] |= 1 << (chosen[k] - 1);
          }
        }
        return;
      }
      if (
        sum + suffixMin[pos] > maxCircle ||
        sum + suffixMax[pos] < minCircle
      ) {
        return;
      }
      let candidates = shaftCands[pos];
      const priorPeers = arrow.priorPeers[pos];
      for (let j = 0; j < priorPeers.length; j++) {
        candidates &= ~(1 << (chosen[priorPeers[j]] - 1));
      }
      while (candidates) {
        const bit = candidates & -candidates;
        candidates ^= bit;
        const digit = bitToDigit(bit);
        if (sum + digit + suffixMin[pos + 1] > maxCircle) break;
        chosen[pos] = digit;
        dfs(pos + 1, sum + digit);
        if (steps > EXACT_TUPLE_MAX_STEPS) return;
      }
    };

    dfs(0, 0);
    if (steps <= EXACT_TUPLE_MAX_STEPS) {
      if (!foundAny) return -1;
      const related = [circleIdx, ...shaft];
      const newCircle = circleMask & supportedCircle;
      if (newCircle === 0) return -1;
      if (newCircle !== circleMask) {
        cand[circleIdx] = newCircle;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({ kind: "arrow", cell: circleIdx, arrow, related });
        }
      }
      for (let k = 0; k < len; k++) {
        const before = cand[shaft[k]];
        const after = before & supportedShaft[k];
        if (after === 0) return -1;
        if (after !== before) {
          cand[shaft[k]] = after;
          changed = 1;
          if (reasonLog) {
            reasonLog.push({ kind: "arrow", cell: shaft[k], arrow, related });
          }
        }
      }
    }
  }
  return changed;
}

function matchCellsToDigits(
  cand: Uint16Array,
  lineCells: number[],
  positions: number[],
  digitMask: number,
  outSupport: Uint16Array,
): boolean {
  const count = positions.length;
  if (count === 0) return true;
  const cellMasks = new Uint16Array(count);
  for (let i = 0; i < count; i++) cellMasks[i] = cand[lineCells[positions[i]]];
  const localSupport = new Uint16Array(count);
  if (!allDiffBijectionSupport(cellMasks, digitMask, localSupport)) {
    return false;
  }
  for (let i = 0; i < count; i++) {
    outSupport[positions[i]] |= localSupport[i];
  }
  return true;
}

export function propagateSandwiches(
  ctx: SolverContext,
  cand: Uint16Array,
  reasonLog: ReasonLogEntry[] | null = null,
): PropagationResult {
  let changed: PropagationResult = 0;
  const { size, sandwiches, sandwichSubsets, midAllMask } = ctx;
  const bitOne = 1;
  const bitMax = 1 << (size - 1);

  for (let si = 0; si < sandwiches.length; si++) {
    const sandwich = sandwiches[si];
    const lineCells = sandwich.cells;
    const subsets = sandwichSubsets.get(sandwich.sum);
    if (!subsets || subsets.length === 0) return -1;

    const supported = new Uint16Array(size);
    let anyValid = false;

    for (let posOne = 0; posOne < size; posOne++) {
      if ((cand[lineCells[posOne]] & bitOne) === 0) continue;
      for (let posMax = 0; posMax < size; posMax++) {
        if (posMax === posOne) continue;
        if ((cand[lineCells[posMax]] & bitMax) === 0) continue;

        const lo = posOne < posMax ? posOne : posMax;
        const hi = posOne < posMax ? posMax : posOne;
        const insideLen = hi - lo - 1;

        for (let subIdx = 0; subIdx < subsets.length; subIdx++) {
          const subset = subsets[subIdx];
          if (subset.len !== insideLen) continue;

          const insidePos: number[] = [];
          const outsidePos: number[] = [];
          for (let pos = 0; pos < size; pos++) {
            if (pos === posOne || pos === posMax) continue;
            if (pos > lo && pos < hi) insidePos.push(pos);
            else outsidePos.push(pos);
          }

          const tmpSupport = new Uint16Array(size);
          if (
            !matchCellsToDigits(
              cand,
              lineCells,
              insidePos,
              subset.mask,
              tmpSupport,
            )
          ) {
            continue;
          }
          const outsideMask = midAllMask ^ subset.mask;
          if (
            !matchCellsToDigits(
              cand,
              lineCells,
              outsidePos,
              outsideMask,
              tmpSupport,
            )
          ) {
            continue;
          }

          anyValid = true;
          supported[posOne] |= bitOne;
          supported[posMax] |= bitMax;
          for (let pos = 0; pos < size; pos++) {
            supported[pos] |= tmpSupport[pos];
          }
        }
      }
    }

    if (!anyValid) return -1;
    for (let pos = 0; pos < size; pos++) {
      const idx = lineCells[pos];
      const before = cand[idx];
      const after = before & supported[pos];
      if (after === 0) return -1;
      if (after !== before) {
        cand[idx] = after;
        changed = 1;
        if (reasonLog) {
          reasonLog.push({
            kind: "sandwich",
            cell: idx,
            sandwich,
            related: lineCells,
          });
        }
      }
    }
  }
  return changed;
}

export interface VariantPropagatorEntry {
  name: string;
  fn: (
    ctx: SolverContext,
    cand: Uint16Array,
    reasonLog: ReasonLogEntry[] | null,
  ) => PropagationResult;
}

export const VARIANT_PROPAGATORS: readonly VariantPropagatorEntry[] = [
  { name: "Kropki / XV / Nonconsecutive", fn: propagateEdges },
  { name: "Palindrome", fn: propagatePalindromes },
  { name: "Alternating Parity", fn: propagateParityLines },
  { name: "Parity Line", fn: propagateSameParityLines },
  { name: "German Whispers", fn: propagateGermanWhispers },
  { name: "Modular Line", fn: propagateModularLines },
  { name: "Thermometer", fn: propagateThermos },
  { name: "Renban", fn: propagateRenbans },
  { name: "Quadruple", fn: propagateQuadruples },
  { name: "Killer Cage", fn: propagateCages },
  { name: "Arrow", fn: propagateArrows },
  { name: "Region Sum Line", fn: propagateRegionSumLines },
  { name: "10-Line", fn: propagateTenLines },
  { name: "Sandwich", fn: propagateSandwiches },
];

export function propagate(ctx: SolverContext, state: SolverState): boolean {
  const { size, cellCount, units } = ctx;
  const { cand, val } = state;

  let progress = true;
  while (progress) {
    progress = false;

    // 1. Naked singles
    for (let i = 0; i < cellCount; i++) {
      if (val[i] === 0) {
        const mask = cand[i];
        if (mask === 0) return false;
        if ((mask & (mask - 1)) === 0) {
          if (!assign(ctx, cand, val, i, bitToDigit(mask))) return false;
          progress = true;
        }
      }
    }

    // 2. Hidden singles in each unit (row, col, box)
    for (let ui = 0; ui < units.length; ui++) {
      const cells = units[ui].cells;
      let union = 0;
      for (let k = 0; k < size; k++) union |= cand[cells[k]];
      if (union !== ctx.allMask) return false;

      for (let digit = 1; digit <= size; digit++) {
        const bit = 1 << (digit - 1);
        let spot = -1;
        let count = 0;
        for (let k = 0; k < size; k++) {
          const idx = cells[k];
          if (cand[idx] & bit) {
            spot = idx;
            count++;
            if (count > 1) break;
          }
        }
        if (count === 0) return false;
        if (count === 1 && val[spot] === 0) {
          if (!assign(ctx, cand, val, spot, digit)) return false;
          progress = true;
        }
      }
    }

    // 3. Variant propagators (ordered fastest -> heaviest)
    if (ctx.palindromes.length > 0) {
      const res = propagatePalindromes(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.parityLines.length > 0) {
      const res = propagateParityLines(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.sameParityLines.length > 0) {
      const res = propagateSameParityLines(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.germanWhispers.length > 0) {
      const res = propagateGermanWhispers(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.modularLines.length > 0) {
      const res = propagateModularLines(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.thermos.length > 0) {
      const res = propagateThermos(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.constrainedEdges.length > 0) {
      const res = propagateEdges(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.renbans.length > 0) {
      const res = propagateRenbans(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.quadruples.length > 0) {
      const res = propagateQuadruples(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.tenLines.length > 0) {
      const res = propagateTenLines(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.regionSumLines.length > 0) {
      const res = propagateRegionSumLines(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.sumCages.length > 0) {
      const res = propagateCages(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.arrows.length > 0) {
      const res = propagateArrows(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
    if (ctx.sandwiches.length > 0) {
      const res = propagateSandwiches(ctx, cand);
      if (res < 0) return false;
      if (res > 0) progress = true;
    }
  }
  return true;
}
