/** A rectangular 2D grid of single-character cells. */
export type Matrix = string[][];

function dimensions(grid: Matrix): { rows: number; cols: number } {
  return { rows: grid.length, cols: grid.length > 0 ? grid[0].length : 0 };
}

/** Rotates a matrix 90 degrees clockwise. */
export function rotateMatrix90(grid: Matrix): Matrix {
  const { rows, cols } = dimensions(grid);
  if (rows === 0 || cols === 0) {
    return [];
  }
  const result: Matrix = Array.from({ length: cols }, () =>
    Array(rows).fill(""),
  );
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      result[c][rows - 1 - r] = grid[r][c];
    }
  }
  return result;
}

/** Rotates a matrix 180 degrees. */
export function rotateMatrix180(grid: Matrix): Matrix {
  return grid.map((row) => [...row].reverse()).reverse();
}

/** Rotates a matrix 270 degrees clockwise (90 degrees counter-clockwise). */
export function rotateMatrix270(grid: Matrix): Matrix {
  const { rows, cols } = dimensions(grid);
  if (rows === 0 || cols === 0) {
    return [];
  }
  const result: Matrix = Array.from({ length: cols }, () =>
    Array(rows).fill(""),
  );
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      result[cols - 1 - c][r] = grid[r][c];
    }
  }
  return result;
}

/** Swaps rows and columns of a matrix. */
export function transposeMatrix(grid: Matrix): Matrix {
  const { rows, cols } = dimensions(grid);
  if (rows === 0 || cols === 0) {
    return [];
  }
  const result: Matrix = Array.from({ length: cols }, () =>
    Array(rows).fill(""),
  );
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      result[c][r] = grid[r][c];
    }
  }
  return result;
}

/** Flips a matrix horizontally (reverses each row). */
export function mirrorMatrixH(grid: Matrix): Matrix {
  return grid.map((row) => [...row].reverse());
}

/** Flips a matrix vertically (reverses row order). */
export function mirrorMatrixV(grid: Matrix): Matrix {
  return [...grid].reverse().map((row) => [...row]);
}

/** Parses multiline text into a matrix of characters. */
export function parseMatrix(text: string): Matrix {
  if (text === "") {
    return [];
  }
  return text
    .replace(/\r?\n$/, "")
    .split(/\r?\n/)
    .map((line) => [...line]);
}

/** Formats a matrix back into multiline text. */
export function formatMatrix(grid: Matrix): string {
  return grid.map((row) => row.join("")).join("\n");
}
