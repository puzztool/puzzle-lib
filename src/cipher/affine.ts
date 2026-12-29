const UPPER_A = "A".charCodeAt(0);
const UPPER_Z = "Z".charCodeAt(0);
const LOWER_A = "a".charCodeAt(0);
const LOWER_Z = "z".charCodeAt(0);
const ALPHA_LENGTH = 26;

function isUpperAlpha(code: number): boolean {
  return code >= UPPER_A && code <= UPPER_Z;
}

function isLowerAlpha(code: number): boolean {
  return code >= LOWER_A && code <= LOWER_Z;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x;
}

function validateAffineKey(a: number, b: number): void {
  if (!isValidAffineKey(a)) {
    throw new RangeError(
      `Invalid affine key ${a}: must be coprime with ${ALPHA_LENGTH}`,
    );
  }
  if (!Number.isInteger(b)) {
    throw new RangeError(`Invalid affine shift ${b}: must be an integer`);
  }
}

function applyAffine(text: string, mult: number, shift: number): string {
  const result: string[] = [];

  for (const ch of text) {
    const code = ch.charCodeAt(0);
    let base: number;
    if (isLowerAlpha(code)) {
      base = LOWER_A;
    } else if (isUpperAlpha(code)) {
      base = UPPER_A;
    } else {
      result.push(ch);
      continue;
    }

    const mapped = (mult * (code - base) + shift) % ALPHA_LENGTH;
    result.push(String.fromCharCode(mapped + base));
  }

  return result.join("");
}

/**
 * Computes the modular multiplicative inverse of `a` modulo `m`,
 * returning the integer `x` in `[0, m - 1]` such that `(a * x) % m === 1`
 * (or `0` when `m === 1`).
 *
 * Throws a `RangeError` if `a` or `m` is not an integer, if `m <= 0`,
 * or if `a` and `m` are not coprime.
 */
export function modInverse(a: number, m: number): number {
  if (!Number.isInteger(a) || !Number.isInteger(m)) {
    throw new RangeError("Arguments a and m must be integers");
  }
  if (m <= 0) {
    throw new RangeError("Modulus m must be a positive integer");
  }
  if (m === 1) {
    return 0;
  }

  let oldR = mod(a, m);
  let r = m;
  let oldS = 1;
  let s = 0;

  while (r !== 0) {
    const q = Math.floor(oldR / r);
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }

  if (oldR !== 1) {
    throw new RangeError(`Modular inverse does not exist for ${a} mod ${m}`);
  }

  return mod(oldS, m);
}

/**
 * Returns true if `a` is a valid Affine cipher multiplicative key
 * (an integer coprime with 26).
 */
export function isValidAffineKey(a: number): boolean {
  return Number.isInteger(a) && gcd(a, ALPHA_LENGTH) === 1;
}

/**
 * Encrypts text using the Affine cipher `E(x) = (a * x + b) mod 26`.
 * Preserves letter case and leaves non-alpha characters unchanged.
 *
 * Throws a `RangeError` if `a` is not coprime with 26 or `b` is not an integer.
 */
export function affineEncrypt(text: string, a: number, b: number): string {
  validateAffineKey(a, b);
  return applyAffine(text, mod(a, ALPHA_LENGTH), mod(b, ALPHA_LENGTH));
}

/**
 * Decrypts text using the Affine cipher `D(x) = a^-1 * (x - b) mod 26`.
 * Preserves letter case and leaves non-alpha characters unchanged.
 *
 * Throws a `RangeError` if `a` is not coprime with 26 or `b` is not an integer.
 */
export function affineDecrypt(text: string, a: number, b: number): string {
  validateAffineKey(a, b);
  const aInv = modInverse(a, ALPHA_LENGTH);
  const shift = mod(b, ALPHA_LENGTH);
  return applyAffine(text, aInv, mod(-aInv * shift, ALPHA_LENGTH));
}
