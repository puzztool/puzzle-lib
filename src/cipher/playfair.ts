const PLAYFAIR_ALPHABET = "ABCDEFGHIKLMNOPQRSTUVWXYZ";
const GRID_SIZE = 5;

function normalizeLetter(ch: string): string | null {
  const upper = ch.toUpperCase();
  if (upper === "J") {
    return "I";
  }
  return upper >= "A" && upper <= "Z" ? upper : null;
}

/** Builds the 5x5 Playfair grid from a keyword, merging I/J. */
export function buildPlayfairGrid(keyword: string): string[][] {
  const letters: string[] = [];
  const seen = new Set<string>();
  for (const ch of keyword) {
    const letter = normalizeLetter(ch);
    if (letter !== null && !seen.has(letter)) {
      seen.add(letter);
      letters.push(letter);
    }
  }
  for (const letter of PLAYFAIR_ALPHABET) {
    if (!seen.has(letter)) {
      seen.add(letter);
      letters.push(letter);
    }
  }

  const grid: string[][] = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    grid.push(letters.slice(row * GRID_SIZE, (row + 1) * GRID_SIZE));
  }
  return grid;
}

function preparePlaintext(plaintext: string): string[] {
  const letters: string[] = [];
  for (const ch of plaintext) {
    const letter = normalizeLetter(ch);
    if (letter !== null) {
      letters.push(letter);
    }
  }

  const digraphs: string[] = [];
  for (let i = 0; i < letters.length; i++) {
    const first = letters[i];
    const second = i + 1 < letters.length ? letters[i + 1] : null;
    if (second === null) {
      digraphs.push(first + "X");
    } else if (first === second) {
      digraphs.push(first + "X");
    } else {
      digraphs.push(first + second);
      i++;
    }
  }
  return digraphs;
}

function findPosition(
  grid: string[][],
  letter: string,
): { row: number; col: number } {
  for (let row = 0; row < GRID_SIZE; row++) {
    const col = grid[row].indexOf(letter);
    if (col !== -1) {
      return { row, col };
    }
  }
  throw new Error(`Letter ${letter} not found in Playfair grid`);
}

function transformDigraph(
  grid: string[][],
  digraph: string,
  direction: 1 | -1,
): string {
  const first = findPosition(grid, digraph[0]);
  const second = findPosition(grid, digraph[1]);
  if (first.row === second.row) {
    return (
      grid[first.row][(first.col + direction + GRID_SIZE) % GRID_SIZE] +
      grid[second.row][(second.col + direction + GRID_SIZE) % GRID_SIZE]
    );
  }
  if (first.col === second.col) {
    return (
      grid[(first.row + direction + GRID_SIZE) % GRID_SIZE][first.col] +
      grid[(second.row + direction + GRID_SIZE) % GRID_SIZE][second.col]
    );
  }
  return grid[first.row][second.col] + grid[second.row][first.col];
}

/** Encrypts text using the Playfair digraph cipher with the given keyword. */
export function playfairEncrypt(plaintext: string, keyword: string): string {
  const grid = buildPlayfairGrid(keyword);
  return preparePlaintext(plaintext)
    .map((digraph) => transformDigraph(grid, digraph, 1))
    .join("");
}

/** Decrypts text using the Playfair digraph cipher with the given keyword. */
export function playfairDecrypt(ciphertext: string, keyword: string): string {
  const grid = buildPlayfairGrid(keyword);
  const letters: string[] = [];
  for (const ch of ciphertext) {
    const letter = normalizeLetter(ch);
    if (letter !== null) {
      letters.push(letter);
    }
  }
  if (letters.length % 2 !== 0) {
    throw new Error("Playfair ciphertext must have an even number of letters");
  }
  let result = "";
  for (let i = 0; i < letters.length; i += 2) {
    result += transformDigraph(grid, letters[i] + letters[i + 1], -1);
  }
  return result;
}
