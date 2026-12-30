/** A rectangular grid of string cells, which is read but never mutated. */
export type Matrix = readonly (readonly string[])[];

function getWidth(grid: Matrix): number {
  const width = grid[0]?.length ?? 0;
  if (grid.some((row) => row.length !== width)) {
    throw new RangeError("Matrix rows must have equal lengths");
  }
  return width;
}

/** Swap rows and columns. */
export function transposeMatrix(grid: Matrix): string[][] {
  const width = getWidth(grid);
  return Array.from({ length: width }, (_, column) =>
    grid.map((row) => row[column]),
  );
}

/** Rotate 90 degrees clockwise. */
export function rotateMatrix90(grid: Matrix): string[][] {
  return transposeMatrix(grid).map((row) => row.reverse());
}

/** Rotate 180 degrees. */
export function rotateMatrix180(grid: Matrix): string[][] {
  getWidth(grid);
  return [...grid].reverse().map((row) => [...row].reverse());
}

/** Rotate 270 degrees clockwise (90 degrees counterclockwise). */
export function rotateMatrix270(grid: Matrix): string[][] {
  return transposeMatrix(grid).reverse();
}

/** Mirror horizontally, reversing each row. */
export function mirrorMatrixH(grid: Matrix): string[][] {
  getWidth(grid);
  return grid.map((row) => [...row].reverse());
}

/** Mirror vertically, reversing the row order. */
export function mirrorMatrixV(grid: Matrix): string[][] {
  getWidth(grid);
  return [...grid].reverse().map((row) => [...row]);
}

/** Parse a text grid into Unicode code-point cells without trimming spaces. */
export function parseMatrix(text: string): string[][] {
  return text === "" ? [] : text.split(/\r\n|\n|\r/).map((row) => [...row]);
}

/** Format a grid with newline-separated rows. */
export function formatMatrix(grid: Matrix): string {
  return grid.map((row) => row.join("")).join("\n");
}
