const ALPHA_LENGTH = 26;
const SQUARE_SIZE = 5;

type GridPosition = { row: number; column: number };

/**
 * Builds the 5x5 Playfair key square: the distinct letters of `keyword`
 * first (with J folded into I), then the rest of the alphabet in order.
 * Returns five rows of five letters, e.g. for drawing the grid next to the
 * cipher text.
 */
export function buildPlayfairGrid(keyword: string): string[][] {
  const used = new Set<string>();
  const letters: string[] = [];

  const add = (ch: string) => {
    let letter = ch.toUpperCase();
    if (letter === "J") {
      letter = "I";
    }
    if (letter < "A" || letter > "Z" || used.has(letter)) {
      return;
    }
    used.add(letter);
    letters.push(letter);
  };

  for (const ch of keyword) {
    add(ch);
  }
  for (let i = 0; i < ALPHA_LENGTH; i++) {
    add(String.fromCharCode("A".charCodeAt(0) + i));
  }

  const square: string[][] = [];
  for (let row = 0; row < SQUARE_SIZE; row++) {
    square.push(letters.slice(row * SQUARE_SIZE, (row + 1) * SQUARE_SIZE));
  }
  return square;
}

function locate(square: string[][], letter: string): GridPosition {
  for (let row = 0; row < SQUARE_SIZE; row++) {
    for (let column = 0; column < SQUARE_SIZE; column++) {
      if (square[row][column] === letter) {
        return { row, column };
      }
    }
  }
  throw new Error(`Letter ${letter} is not in the key square`);
}

/** Folds J into I and strips everything that is not an A-Z letter. */
function normalizeLetters(text: string): string[] {
  const letters: string[] = [];
  for (const ch of text.toUpperCase()) {
    if (ch >= "A" && ch <= "Z") {
      letters.push(ch === "J" ? "I" : ch);
    }
  }
  return letters;
}

/**
 * Splits the letters into digraphs for encryption: a doubled letter inside a
 * pair gets `filler` inserted between the two, and a trailing odd letter is
 * padded with `filler`.
 */
function prepareDigraphs(letters: string[], filler: string): string[] {
  const digraphs: string[] = [];
  let index = 0;

  while (index < letters.length) {
    const first = letters[index];
    const second = index + 1 < letters.length ? letters[index + 1] : "";

    if (second === "") {
      digraphs.push(first + filler);
      index += 1;
    } else if (first === second) {
      digraphs.push(first + filler);
      index += 1;
    } else {
      digraphs.push(first + second);
      index += 2;
    }
  }

  return digraphs;
}

function encryptDigraph(
  square: string[][],
  first: string,
  second: string,
): string {
  const a = locate(square, first);
  const b = locate(square, second);

  if (a.row === b.row) {
    // Same row: each letter moves one place to the right.
    return (
      square[a.row][(a.column + 1) % SQUARE_SIZE] +
      square[b.row][(b.column + 1) % SQUARE_SIZE]
    );
  }
  if (a.column === b.column) {
    // Same column: each letter moves one place down.
    return (
      square[(a.row + 1) % SQUARE_SIZE][a.column] +
      square[(b.row + 1) % SQUARE_SIZE][b.column]
    );
  }
  // Rectangle: swap the columns.
  return square[a.row][b.column] + square[b.row][a.column];
}

function decryptDigraph(
  square: string[][],
  first: string,
  second: string,
): string {
  const a = locate(square, first);
  const b = locate(square, second);

  if (a.row === b.row) {
    // Same row: each letter moves one place to the left.
    return (
      square[a.row][(a.column + SQUARE_SIZE - 1) % SQUARE_SIZE] +
      square[b.row][(b.column + SQUARE_SIZE - 1) % SQUARE_SIZE]
    );
  }
  if (a.column === b.column) {
    // Same column: each letter moves one place up.
    return (
      square[(a.row + SQUARE_SIZE - 1) % SQUARE_SIZE][a.column] +
      square[(b.row + SQUARE_SIZE - 1) % SQUARE_SIZE][b.column]
    );
  }
  // Rectangle: swap the columns.
  return square[a.row][b.column] + square[b.row][a.column];
}

function assertSingleLetter(value: string, name: string): string {
  const letter = value.toUpperCase();
  if (letter.length !== 1 || letter < "A" || letter > "Z" || letter === "J") {
    throw new Error(
      `${name} must be a single letter other than J, got "${value}"`,
    );
  }
  return letter;
}

/**
 * Encrypts text using the Playfair cipher with the given key square.
 *
 * The text is uppercased, J is treated as I and every character that is not
 * an A-Z letter (spaces, punctuation, digits) is dropped. The remaining
 * letters are split into digraphs: a doubled letter inside a pair gets
 * `filler` inserted between the two letters, and a trailing odd letter is
 * padded with `filler` (default "X").
 */
export function playfairEncrypt(
  text: string,
  key: string,
  filler = "X",
): string {
  const fillerLetter = assertSingleLetter(filler, "Filler");
  const square = buildPlayfairGrid(key);
  const digraphs = prepareDigraphs(normalizeLetters(text), fillerLetter);

  return digraphs
    .map((digraph) => encryptDigraph(square, digraph[0], digraph[1]))
    .join("");
}

/**
 * Decrypts text produced by `playfairEncrypt` with the same key.
 *
 * The text is uppercased, J is treated as I and every character that is not
 * an A-Z letter is dropped, then each digraph is mapped back through the key
 * square. The result is the raw plaintext letters: filler letters inserted
 * while encrypting are left in place, since removing them would be ambiguous.
 */
export function playfairDecrypt(text: string, key: string): string {
  const square = buildPlayfairGrid(key);
  const letters = normalizeLetters(text);
  const result: string[] = [];

  for (let index = 0; index < letters.length; index += 2) {
    const first = letters[index];
    if (index + 1 >= letters.length) {
      // An unpaired trailing letter cannot be decrypted; leave it as it is.
      result.push(first);
      break;
    }
    result.push(decryptDigraph(square, first, letters[index + 1]));
  }

  return result.join("");
}
