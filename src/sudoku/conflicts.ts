import {
  MOD3_PERMS,
  allOrthogonalEdges,
  cellName,
  getUnits,
  getVisiblePeers,
  hasConflicts,
  idxOf,
  maxSandwichSum,
  quadrupleCells,
  satisfiesKropki,
  satisfiesXV,
  splitLineIntoRegionSegments,
} from "./model.js";
import type {
  ConflictReport,
  KropkiMark,
  QuadrupleConstraint,
  SudokuPuzzle,
  Units,
  XvMark,
} from "./types.js";

function isQuadrupleFeasible(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  quad: QuadrupleConstraint,
): boolean {
  const size = puzzle.size;
  const cells = quadrupleCells(quad.row, quad.col, size);
  const reqCounts = new Map<number, number>();
  for (const digit of quad.digits) {
    if (!Number.isInteger(digit) || digit < 1 || digit > size) return false;
    reqCounts.set(digit, (reqCounts.get(digit) || 0) + 1);
  }

  const placedCounts = new Map<number, number>();
  const emptyPositions: number[] = [];
  for (let slot = 0; slot < 4; slot++) {
    const val = board[cells[slot]];
    if (val) {
      placedCounts.set(val, (placedCounts.get(val) || 0) + 1);
    } else {
      emptyPositions.push(slot);
    }
  }

  const remainingDigits: number[] = [];
  for (const [digit, needed] of reqCounts.entries()) {
    const placed = placedCounts.get(digit) || 0;
    for (let i = placed; i < needed; i++) {
      remainingDigits.push(digit);
    }
  }

  if (remainingDigits.length > emptyPositions.length) return false;
  if (remainingDigits.length === 0) return true;

  const peerMatrix = Array.from({ length: 4 }, (_, i) => {
    const peerSet = getVisiblePeers(puzzle, cells[i], {
      includeKnight: true,
      includeKing: true,
      includeCages: true,
      includeRenbans: true,
    });
    return cells.map((other, j) => i !== j && peerSet.has(other));
  });

  const assignedValues = cells.map((idx) => board[idx]);
  const usedSlot = new Uint8Array(4);

  const assignRequired = (reqIdx: number): boolean => {
    if (reqIdx === remainingDigits.length) return true;
    const digit = remainingDigits[reqIdx];
    for (const pos of emptyPositions) {
      if (usedSlot[pos]) continue;
      let canPlace = true;
      for (let j = 0; j < 4; j++) {
        if (peerMatrix[pos][j] && assignedValues[j] === digit) {
          canPlace = false;
          break;
        }
      }
      if (!canPlace) continue;
      usedSlot[pos] = 1;
      assignedValues[pos] = digit;
      if (assignRequired(reqIdx + 1)) return true;
      usedSlot[pos] = 0;
      assignedValues[pos] = 0;
    }
    return false;
  };

  return assignRequired(0);
}

function checkCellRangesAndUnits(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  units: Units,
  report: ConflictReport,
): void {
  const size = puzzle.size;
  const cellCount = size * size;
  for (let idx = 0; idx < cellCount; idx++) {
    const val = board[idx];
    if (val && (!Number.isInteger(val) || val < 1 || val > size)) {
      report.conflictCells.add(idx);
      report.messages.push(
        `Invalid digit ${val} at ${cellName(idx, size)} (must be 1–${size})`,
      );
    }
  }

  const checkUnit = (cells: number[], label: string): void => {
    const seen = new Map<number, number>();
    for (const idx of cells) {
      const val = board[idx];
      if (!val) continue;
      const prev = seen.get(val);
      if (prev !== undefined) {
        report.conflictCells.add(prev);
        report.conflictCells.add(idx);
        report.messages.push(`Duplicate ${val} in ${label}`);
      } else {
        seen.set(val, idx);
      }
    }
  };

  units.rows.forEach((unit, i) => checkUnit(unit, `Row ${i + 1}`));
  units.cols.forEach((unit, i) => checkUnit(unit, `Col ${i + 1}`));
  units.boxes.forEach((unit, i) => checkUnit(unit, `Box ${i + 1}`));
}

function checkChessConstraints(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  const checkDeltas = (
    deltas: ReadonlyArray<readonly [number, number]>,
    ruleName: string,
  ): void => {
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const cellA = idxOf(row, col, size);
        const valA = board[cellA];
        if (!valA) continue;
        for (const [rowDelta, colDelta] of deltas) {
          const nextRow = row + rowDelta;
          const nextCol = col + colDelta;
          if (
            nextRow >= 0 &&
            nextRow < size &&
            nextCol >= 0 &&
            nextCol < size
          ) {
            const cellB = idxOf(nextRow, nextCol, size);
            if (board[cellB] === valA) {
              report.conflictCells.add(cellA);
              report.conflictCells.add(cellB);
              report.messages.push(
                `${ruleName} duplicate ${valA} at ${cellName(cellA, size)} & ${cellName(cellB, size)}`,
              );
            }
          }
        }
      }
    }
  };

  if (puzzle.antiKnight) {
    // Only scan the 4 downward half-plane knight offsets so each conflicting
    // pair is detected once as we traverse top-to-bottom.
    checkDeltas(
      [
        [1, 2],
        [2, 1],
        [2, -1],
        [1, -2],
      ],
      "Anti-Knight",
    );
  }

  if (puzzle.antiKing) {
    // Orthogonal neighbors are already checked by rows/cols; check only the 2
    // downward diagonals so each pair is reported once.
    checkDeltas(
      [
        [1, 1],
        [1, -1],
      ],
      "Anti-King",
    );
  }
}

function checkThermos(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  for (const thermo of puzzle.thermos) {
    if (thermo.length > size) {
      thermo.forEach((idx) => report.conflictCells.add(idx));
      report.messages.push(
        `Thermometer length (${thermo.length}) exceeds grid size (${size})`,
      );
      continue;
    }
    for (let i = 0; i < thermo.length; i++) {
      const valA = board[thermo[i]];
      if (!valA) continue;
      if (valA < i + 1 || valA > size - (thermo.length - 1 - i)) {
        report.conflictCells.add(thermo[i]);
        report.messages.push(
          `Thermometer bound violated at ${cellName(thermo[i], size)}`,
        );
      }
      for (let j = i + 1; j < thermo.length; j++) {
        const valB = board[thermo[j]];
        if (valB && valB - valA < j - i) {
          report.conflictCells.add(thermo[i]);
          report.conflictCells.add(thermo[j]);
          report.messages.push(
            `Thermometer must increase from ${cellName(thermo[i], size)} to ${cellName(thermo[j], size)}`,
          );
        }
      }
    }
  }
}

function checkCages(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  for (const cage of puzzle.cages) {
    if (cage.cells.length > size) {
      cage.cells.forEach((idx) => report.conflictCells.add(idx));
      report.messages.push("Killer cage cannot complete without repeats");
    }
    const seen = new Map<number, number>();
    let sum = 0;
    let emptyCount = 0;
    for (const idx of cage.cells) {
      const val = board[idx];
      if (!val) {
        emptyCount++;
        continue;
      }
      sum += val;
      const prev = seen.get(val);
      if (prev !== undefined) {
        report.conflictCells.add(prev);
        report.conflictCells.add(idx);
        report.messages.push(`Duplicate ${val} in killer cage`);
      } else {
        seen.set(val, idx);
      }
    }
    if (cage.sum !== null && cage.sum !== undefined) {
      if (emptyCount === 0 && sum !== cage.sum) {
        cage.cells.forEach((idx) => report.conflictCells.add(idx));
        report.messages.push(
          `Killer cage sums to ${sum}, expected ${cage.sum}`,
        );
      } else if (emptyCount > 0) {
        const unused: number[] = [];
        for (let digit = 1; digit <= size; digit++) {
          if (!seen.has(digit)) unused.push(digit);
        }
        if (unused.length < emptyCount) {
          cage.cells.forEach((idx) => report.conflictCells.add(idx));
          report.messages.push("Killer cage cannot complete without repeats");
        } else {
          let minAdd = 0;
          let maxAdd = 0;
          for (let k = 0; k < emptyCount; k++) {
            minAdd += unused[k];
            maxAdd += unused[unused.length - 1 - k];
          }
          if (sum + minAdd > cage.sum || sum + maxAdd < cage.sum) {
            cage.cells.forEach((idx) => report.conflictCells.add(idx));
            report.messages.push(
              `Killer cage target ${cage.sum} is unreachable`,
            );
          }
        }
      }
    }
  }
}

function checkArrows(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  for (const arrow of puzzle.arrows) {
    const circleVal = board[arrow.circle];
    let shaftSum = 0;
    let emptyShaft = 0;
    for (const shaftIdx of arrow.shaft) {
      const shaftVal = board[shaftIdx];
      if (shaftVal) shaftSum += shaftVal;
      else emptyShaft++;
    }
    if (circleVal) {
      if (emptyShaft === 0 && shaftSum !== circleVal) {
        report.conflictCells.add(arrow.circle);
        arrow.shaft.forEach((idx) => report.conflictCells.add(idx));
        report.messages.push(
          `Arrow at ${cellName(arrow.circle, size)} sums to ${shaftSum}, expected ${circleVal}`,
        );
      } else if (
        emptyShaft > 0 &&
        (shaftSum + emptyShaft > circleVal ||
          shaftSum + emptyShaft * size < circleVal)
      ) {
        report.conflictCells.add(arrow.circle);
        arrow.shaft.forEach((idx) => report.conflictCells.add(idx));
        report.messages.push(
          `Arrow at ${cellName(arrow.circle, size)} cannot reach ${circleVal}`,
        );
      }
    } else if (shaftSum + emptyShaft > size) {
      report.conflictCells.add(arrow.circle);
      arrow.shaft.forEach((idx) => report.conflictCells.add(idx));
      report.messages.push(
        emptyShaft === 0
          ? `Arrow shaft sum ${shaftSum} exceeds maximum digit ${size}`
          : `Arrow shaft minimum sum ${shaftSum + emptyShaft} exceeds maximum digit ${size}`,
      );
    }
  }
}

function checkQuadruples(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  for (const quad of puzzle.quadruples) {
    if (quad.digits.length === 0) continue;
    if (!isQuadrupleFeasible(puzzle, board, quad)) {
      const cells = quadrupleCells(quad.row, quad.col, size);
      cells.forEach((idx) => report.conflictCells.add(idx));
      report.conflictQuads.add(`${quad.row},${quad.col}`);
      report.messages.push(
        `Quadruple {${quad.digits.join(",")}} at R${quad.row + 1}C${quad.col + 1}–R${quad.row + 2}C${quad.col + 2} cannot be satisfied`,
      );
    }
  }
}

function checkPalindromes(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  for (const line of puzzle.palindromes) {
    const len = line.length;
    for (let i = 0; i < Math.floor(len / 2); i++) {
      const cellA = line[i];
      const cellB = line[len - 1 - i];
      const valA = board[cellA];
      const valB = board[cellB];
      if (valA && valB && valA !== valB) {
        report.conflictCells.add(cellA);
        report.conflictCells.add(cellB);
        report.messages.push(
          `Palindrome mismatch between ${cellName(cellA, size)} (${valA}) & ${cellName(cellB, size)} (${valB})`,
        );
      }
    }
  }
}

function checkParityLines(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  // Alternating Parity lines (yellow)
  for (const line of puzzle.parityLines) {
    let firstFilledPos = -1;
    let firstParity = -1;
    for (let i = 0; i < line.length; i++) {
      const val = board[line[i]];
      if (!val) continue;
      if (firstFilledPos === -1) {
        firstFilledPos = i;
        firstParity = val & 1;
      } else {
        const expectedParity = firstParity ^ ((i - firstFilledPos) & 1);
        if ((val & 1) !== expectedParity) {
          report.conflictCells.add(line[firstFilledPos]);
          report.conflictCells.add(line[i]);
          report.messages.push(
            `Alternating Parity violated between ${cellName(line[firstFilledPos], size)} & ${cellName(line[i], size)}`,
          );
        }
      }
    }
  }
}

function checkSameParityLines(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  // Parity lines (light brown) — all digits on a line share the same parity
  for (const line of puzzle.sameParityLines) {
    let firstFilledPos = -1;
    let firstParity = -1;
    for (let i = 0; i < line.length; i++) {
      const val = board[line[i]];
      if (!val) continue;
      if (firstFilledPos === -1) {
        firstFilledPos = i;
        firstParity = val & 1;
      } else if ((val & 1) !== firstParity) {
        report.conflictCells.add(line[firstFilledPos]);
        report.conflictCells.add(line[i]);
        report.messages.push(
          `Parity violated between ${cellName(line[firstFilledPos], size)} & ${cellName(line[i], size)}`,
        );
      }
    }
  }
}

function checkGermanWhispers(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  // German Whispers (green)
  for (const line of puzzle.germanWhispers) {
    if (line.length < 2) continue;
    for (let i = 0; i < line.length; i++) {
      const val = board[line[i]];
      if (!val) continue;
      if (val - 5 < 1 && val + 5 > size) {
        report.conflictCells.add(line[i]);
        report.messages.push(
          `German Whispers forbids ${val} at ${cellName(line[i], size)}`,
        );
      }
      if (i + 1 < line.length) {
        const nextVal = board[line[i + 1]];
        if (nextVal && Math.abs(val - nextVal) < 5) {
          report.conflictCells.add(line[i]);
          report.conflictCells.add(line[i + 1]);
          report.messages.push(
            `German Whispers difference < 5 between ${cellName(line[i], size)} (${val}) & ${cellName(line[i + 1], size)} (${nextVal})`,
          );
        }
      }
    }
  }
}

function checkRenbans(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  // Renban lines (magenta)
  for (const line of puzzle.renbans) {
    const len = line.length;
    if (len < 2) continue;
    if (len > size) {
      line.forEach((idx) => report.conflictCells.add(idx));
      report.messages.push(
        `Renban line length (${len}) exceeds grid size (${size})`,
      );
      continue;
    }
    const seen = new Map<number, number>();
    let minVal = 99;
    let maxVal = 0;
    let minIdx = -1;
    let maxIdx = -1;
    for (const idx of line) {
      const val = board[idx];
      if (!val) continue;
      const prev = seen.get(val);
      if (prev !== undefined) {
        report.conflictCells.add(prev);
        report.conflictCells.add(idx);
        report.messages.push(`Duplicate ${val} on Renban line`);
      } else {
        seen.set(val, idx);
      }
      if (val < minVal) {
        minVal = val;
        minIdx = idx;
      }
      if (val > maxVal) {
        maxVal = val;
        maxIdx = idx;
      }
    }
    if (minIdx !== -1 && maxVal - minVal >= len) {
      report.conflictCells.add(minIdx);
      report.conflictCells.add(maxIdx);
      report.messages.push(
        `Renban span ${minVal}–${maxVal} cannot fit in ${len} consecutive digits`,
      );
    }
  }
}

function checkModularLines(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  // Modular lines (blue)
  for (const line of puzzle.modularLines) {
    if (line.length < 2) continue;
    let anyPermValid = false;
    for (const perm of MOD3_PERMS) {
      let ok = true;
      for (let i = 0; i < line.length; i++) {
        const val = board[line[i]];
        if (val && val % 3 !== perm[i % 3]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        anyPermValid = true;
        break;
      }
    }
    if (!anyPermValid) {
      const slotResidues = [0, 0, 0];
      const residueSlots = [0, 0, 0];
      for (let i = 0; i < line.length; i++) {
        const val = board[line[i]];
        if (!val) continue;
        const slot = i % 3;
        const mod = val % 3;
        slotResidues[slot] |= 1 << mod;
        residueSlots[mod] |= 1 << slot;
      }
      let flagged = false;
      for (let i = 0; i < line.length; i++) {
        const val = board[line[i]];
        if (!val) continue;
        const slot = i % 3;
        const mod = val % 3;
        if (
          (slotResidues[slot] & ~(1 << mod)) !== 0 ||
          (residueSlots[mod] & ~(1 << slot)) !== 0
        ) {
          report.conflictCells.add(line[i]);
          flagged = true;
        }
      }
      if (!flagged) line.forEach((idx) => report.conflictCells.add(idx));
      report.messages.push(
        `Modular line (mod 3) violated along ${cellName(line[0], size)}–${cellName(line[line.length - 1], size)}`,
      );
    }
  }
}

function checkRegionSumLines(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  for (const line of puzzle.regionSumLines) {
    const segments = splitLineIntoRegionSegments(line, size);
    if (segments.length < 2) continue;
    let globalLo = 0;
    let globalHi = Infinity;
    for (const segment of segments) {
      const cellWeights = new Map<number, number>();
      for (const idx of segment) {
        cellWeights.set(idx, (cellWeights.get(idx) ?? 0) + 1);
      }
      const seen = new Set<number>();
      let sum = 0;
      const emptyWeights: number[] = [];
      for (const [idx, weight] of cellWeights.entries()) {
        const val = board[idx];
        if (!val) {
          emptyWeights.push(weight);
        } else {
          sum += val * weight;
          seen.add(val);
        }
      }
      const unused: number[] = [];
      for (let digit = 1; digit <= size; digit++) {
        if (!seen.has(digit)) unused.push(digit);
      }
      if (emptyWeights.length > unused.length) {
        globalLo = Infinity;
        break;
      }
      emptyWeights.sort((a, b) => b - a);
      let minAdd = 0;
      let maxAdd = 0;
      for (let k = 0; k < emptyWeights.length; k++) {
        minAdd += emptyWeights[k] * unused[k];
        maxAdd += emptyWeights[k] * unused[unused.length - 1 - k];
      }
      const segLo = sum + minAdd;
      const segHi = sum + maxAdd;
      if (segLo > globalLo) globalLo = segLo;
      if (segHi < globalHi) globalHi = segHi;
    }
    if (globalLo > globalHi) {
      line.forEach((idx) => report.conflictCells.add(idx));
      report.messages.push(
        "Region Sum line segments cannot share an equal sum",
      );
    }
  }
}

function checkTenLines(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  for (const line of puzzle.tenLines) {
    if (line.length < 2) continue;
    let states = 1; // bit s set => running segment sum s in 0..9 is reachable
    for (let i = 0; i < line.length; i++) {
      const val = board[line[i]];
      let nextStates = 0;
      const digitLo = val ? val : 1;
      const digitHi = val ? val : size;
      for (let sum = 0; sum < 10; sum++) {
        if ((states & (1 << sum)) === 0) continue;
        for (let digit = digitLo; digit <= digitHi; digit++) {
          const nextSum = sum + digit;
          if (nextSum < 10) nextStates |= 1 << nextSum;
          else if (nextSum === 10) nextStates |= 1;
        }
      }
      states = nextStates;
      if (states === 0) break;
    }
    if ((states & 1) === 0) {
      line.forEach((idx) => report.conflictCells.add(idx));
      report.messages.push(
        "10-Line cannot be divided into segments summing to 10",
      );
    }
  }
}

function checkOrthogonalEdges(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  report: ConflictReport,
): void {
  const size = puzzle.size;
  const edges = allOrthogonalEdges(size);
  const kropkiEnabled = puzzle.kropkiMode !== "none";
  const xvEnabled = puzzle.xvMode !== "none";
  const isFullKropki = puzzle.kropkiMode === "full";
  const isFullXv = puzzle.xvMode === "full";

  for (const edge of edges) {
    const valA = board[edge.cellA];
    const valB = board[edge.cellB];
    if (!valA || !valB) continue;

    if (puzzle.nonConsecutive && Math.abs(valA - valB) === 1) {
      report.conflictCells.add(edge.cellA);
      report.conflictCells.add(edge.cellB);
      report.conflictEdges.add(edge.key);
      report.messages.push(
        `Nonconsecutive violated between ${cellName(edge.cellA, size)} (${valA}) & ${cellName(edge.cellB, size)} (${valB})`,
      );
    }

    const kropkiMark: KropkiMark | null = kropkiEnabled
      ? puzzle.kropki[edge.key] || null
      : null;
    if (kropkiMark || isFullKropki) {
      if (!satisfiesKropki(valA, valB, kropkiMark, isFullKropki)) {
        report.conflictCells.add(edge.cellA);
        report.conflictCells.add(edge.cellB);
        report.conflictEdges.add(edge.key);
        report.messages.push(
          kropkiMark
            ? `Kropki ${kropkiMark === "B" ? "black" : "white"} dot violated between ${cellName(edge.cellA, size)} & ${cellName(edge.cellB, size)}`
            : `Missing Kropki dot (Full Kropki) between ${cellName(edge.cellA, size)} & ${cellName(edge.cellB, size)}`,
        );
      }
    }

    const xvMark: XvMark | null = xvEnabled
      ? puzzle.xv[edge.key] || null
      : null;
    if (xvMark || isFullXv) {
      if (!satisfiesXV(valA, valB, xvMark, isFullXv)) {
        report.conflictCells.add(edge.cellA);
        report.conflictCells.add(edge.cellB);
        report.conflictEdges.add(edge.key);
        report.messages.push(
          xvMark
            ? `${xvMark} constraint violated between ${cellName(edge.cellA, size)} & ${cellName(edge.cellB, size)}`
            : `Missing X/V mark (Full XV) between ${cellName(edge.cellA, size)} & ${cellName(edge.cellB, size)}`,
        );
      }
    }
  }
}

function checkSandwiches(
  puzzle: SudokuPuzzle,
  board: readonly number[],
  units: Units,
  report: ConflictReport,
): void {
  const size = puzzle.size;
  const maxSandwich = maxSandwichSum(size);

  const checkLine = (
    cells: number[],
    target: number | null | undefined,
    isRow: boolean,
    lineIdx: number,
  ): void => {
    if (target === null || target === undefined) return;
    if (!Number.isInteger(target) || target < 0 || target > maxSandwich) {
      if (isRow) report.conflictSandwichRows.add(lineIdx);
      else report.conflictSandwichCols.add(lineIdx);
      report.messages.push(
        `Sandwich ${isRow ? "Row" : "Col"} ${lineIdx + 1} clue (${target}) is out of range (0–${maxSandwich})`,
      );
      return;
    }

    let posOne = -1;
    let posMax = -1;
    for (let i = 0; i < size; i++) {
      if (board[cells[i]] === 1) posOne = i;
      if (board[cells[i]] === size) posMax = i;
    }
    if (posOne !== -1 && posMax !== -1) {
      const lo = Math.min(posOne, posMax);
      const hi = Math.max(posOne, posMax);
      let sum = 0;
      let emptyCount = 0;
      const usedDigits = new Set<number>([1, size]);
      for (let i = 0; i < size; i++) {
        const val = board[cells[i]];
        if (!val) {
          if (i > lo && i < hi) emptyCount++;
        } else if (i > lo && i < hi) {
          sum += val;
          usedDigits.add(val);
        } else {
          usedDigits.add(val);
        }
      }
      let violated = false;
      if (emptyCount === 0) {
        violated = sum !== target;
      } else {
        const available: number[] = [];
        for (let digit = 2; digit <= size - 1; digit++) {
          if (!usedDigits.has(digit)) available.push(digit);
        }
        if (available.length < emptyCount) {
          violated = true;
        } else {
          let minAdd = 0;
          let maxAdd = 0;
          for (let k = 0; k < emptyCount; k++) {
            minAdd += available[k];
            maxAdd += available[available.length - 1 - k];
          }
          if (sum + minAdd > target || sum + maxAdd < target) violated = true;
        }
      }
      if (violated) {
        if (isRow) report.conflictSandwichRows.add(lineIdx);
        else report.conflictSandwichCols.add(lineIdx);
        for (let i = lo; i <= hi; i++) report.conflictCells.add(cells[i]);
        report.messages.push(
          `Sandwich ${isRow ? "Row" : "Col"} ${lineIdx + 1} clue (${target}) violated`,
        );
      }
    } else if (target === 0 && (posOne !== -1 || posMax !== -1)) {
      const pos = posOne !== -1 ? posOne : posMax;
      const otherCrust = posOne !== -1 ? size : 1;
      const leftOk =
        pos > 0 &&
        (board[cells[pos - 1]] === 0 || board[cells[pos - 1]] === otherCrust);
      const rightOk =
        pos < size - 1 &&
        (board[cells[pos + 1]] === 0 || board[cells[pos + 1]] === otherCrust);
      if (!leftOk && !rightOk) {
        if (isRow) report.conflictSandwichRows.add(lineIdx);
        else report.conflictSandwichCols.add(lineIdx);
        report.conflictCells.add(cells[pos]);
        report.messages.push(
          `Sandwich ${isRow ? "Row" : "Col"} ${lineIdx + 1} clue (0) requires 1 and ${size} adjacent`,
        );
      }
    }
  };

  for (let row = 0; row < size; row++) {
    checkLine(units.rows[row], puzzle.sandwichRows[row], true, row);
  }
  for (let col = 0; col < size; col++) {
    checkLine(units.cols[col], puzzle.sandwichCols[col], false, col);
  }
}

/**
 * Validate the current board (givens + user values) against ALL active rules.
 */
export function findConflicts(
  puzzle: SudokuPuzzle,
  board: readonly number[],
): ConflictReport {
  const report: ConflictReport = {
    conflictCells: new Set<number>(),
    conflictEdges: new Set<string>(),
    conflictQuads: new Set<string>(),
    conflictSandwichRows: new Set<number>(),
    conflictSandwichCols: new Set<number>(),
    messages: [],
  };
  const units = getUnits(puzzle.size);

  checkCellRangesAndUnits(puzzle, board, units, report);
  checkChessConstraints(puzzle, board, report);
  checkThermos(puzzle, board, report);
  checkCages(puzzle, board, report);
  checkArrows(puzzle, board, report);
  checkQuadruples(puzzle, board, report);
  checkPalindromes(puzzle, board, report);
  checkParityLines(puzzle, board, report);
  checkSameParityLines(puzzle, board, report);
  checkGermanWhispers(puzzle, board, report);
  checkRenbans(puzzle, board, report);
  checkModularLines(puzzle, board, report);
  checkRegionSumLines(puzzle, board, report);
  checkTenLines(puzzle, board, report);
  checkOrthogonalEdges(puzzle, board, report);
  checkSandwiches(puzzle, board, units, report);

  report.messages = Array.from(new Set(report.messages));
  return report;
}

export function isPuzzleSolved(
  puzzle: SudokuPuzzle,
  board: readonly number[],
): boolean {
  const cellCount = puzzle.size * puzzle.size;
  for (let i = 0; i < cellCount; i++) {
    const val = board[i];
    if (!Number.isInteger(val) || val < 1 || val > puzzle.size) return false;
  }
  return !hasConflicts(findConflicts(puzzle, board));
}
