const UPPER_A = "A".charCodeAt(0);
const LOWER_A = "a".charCodeAt(0);
const ALPHA_LENGTH = 26;

function mod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

function gcd(x: number, y: number): number {
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x;
}

function isUpperAlpha(code: number) {
  return code >= UPPER_A && code <= UPPER_A + ALPHA_LENGTH - 1;
}

function isLowerAlpha(code: number) {
  return code >= LOWER_A && code <= LOWER_A + ALPHA_LENGTH - 1;
}

/**
 * Returns true when `a` can be used as an Affine cipher multiplier: an
 * integer coprime to 26 (1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23 or 25).
 */
export function isValidAffineKey(a: number): boolean {
  return Number.isInteger(a) && gcd(mod(a, ALPHA_LENGTH), ALPHA_LENGTH) === 1;
}

/**
 * Returns the modular multiplicative inverse of `a` modulo `m`: the value x
 * in [0, m) with `a * x ≡ 1 (mod m)`.
 *
 * Throws an Error when `m` is not a positive integer or when `a` has no
 * inverse modulo `m` (i.e. `a` and `m` are not coprime).
 */
export function modInverse(a: number, m: number): number {
  if (!Number.isInteger(m) || m < 1) {
    throw new Error(`Modulus must be a positive integer, got ${m}`);
  }
  if (!Number.isInteger(a)) {
    throw new Error(`Value must be an integer, got ${a}`);
  }
  if (m === 1) {
    return 0;
  }

  // Extended Euclidean algorithm.
  let t = 0;
  let newT = 1;
  let r = m;
  let newR = mod(a, m);

  while (newR !== 0) {
    const quotient = Math.floor(r / newR);
    [t, newT] = [newT, t - quotient * newT];
    [r, newR] = [newR, r - quotient * newR];
  }

  if (r !== 1) {
    throw new Error(`${a} has no inverse modulo ${m}`);
  }

  return mod(t, m);
}

/**
 * Maps a single ASCII letter through the affine function `(a * index + b) mod 26`,
 * preserving its case. Non-letter characters are returned unchanged.
 */
function mapLetter(ch: string, a: number, b: number): string {
  const code = ch.charCodeAt(0);

  let base: number;
  if (isUpperAlpha(code)) {
    base = UPPER_A;
  } else if (isLowerAlpha(code)) {
    base = LOWER_A;
  } else {
    return ch;
  }

  const index = code - base;
  return String.fromCharCode(base + mod(a * index + b, ALPHA_LENGTH));
}

function assertValidAffineKey(a: number): void {
  if (!isValidAffineKey(a)) {
    throw new Error(
      `Affine multiplier must be an integer coprime to 26 (1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25), got ${a}`,
    );
  }
}

/**
 * Encrypts text using the Affine cipher with the given multiplier `a` and
 * shift `b`: each letter is mapped to `(a * x + b) mod 26`, where x is the
 * letter's position (A = 0, B = 1, ...) in the same case. Non-letter
 * characters are returned unchanged.
 *
 * `a` must be an integer coprime to 26 (see `isValidAffineKey`) so that the
 * transformation can be undone by `affineDecrypt`.
 */
export function affineEncrypt(text: string, a: number, b: number): string {
  assertValidAffineKey(a);

  const result: string[] = [];
  for (const ch of text) {
    result.push(mapLetter(ch, a, b));
  }
  return result.join("");
}

/**
 * Decrypts text produced by `affineEncrypt`, mapping each letter back through
 * the inverse of the affine function: `a⁻¹ * (y - b) mod 26`. Non-letter
 * characters are returned unchanged.
 *
 * `a` must be an integer coprime to 26 (see `isValidAffineKey`).
 */
export function affineDecrypt(text: string, a: number, b: number): string {
  assertValidAffineKey(a);

  const inverse = modInverse(a, ALPHA_LENGTH);
  const result: string[] = [];
  for (const ch of text) {
    result.push(mapLetter(ch, inverse, -inverse * b));
  }
  return result.join("");
}
