import { toOrdinal } from "../conversion/character-conversion.js";

const UPPER_A = "A".charCodeAt(0);
const UPPER_Z = "Z".charCodeAt(0);
const LOWER_A = "a".charCodeAt(0);
const LOWER_Z = "z".charCodeAt(0);
const ALPHA_LENGTH = 26;

function isUpperAlpha(code: number) {
  return code >= UPPER_A && code <= UPPER_Z;
}

function isLowerAlpha(code: number) {
  return code >= LOWER_A && code <= LOWER_Z;
}

/**
 * Returns true if the character is an ASCII letter (A-Z or a-z).
 */
export function isAlpha(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return isUpperAlpha(code) || isLowerAlpha(code);
}

/**
 * Rotates a single letter by the given amount, preserving case.
 * Non-alpha characters are returned unchanged.
 */
export function rotateLetter(ch: string, rot: number): string {
  if (ch.length !== 1) {
    throw new Error("Expected a single character");
  }

  rot %= ALPHA_LENGTH;
  if (rot < 0) {
    rot += ALPHA_LENGTH;
  }

  const code = ch.charCodeAt(0);
  let base: number;
  if (isLowerAlpha(code)) {
    base = LOWER_A;
  } else if (isUpperAlpha(code)) {
    base = UPPER_A;
  } else {
    return ch;
  }

  return String.fromCharCode(((code - base + rot) % ALPHA_LENGTH) + base);
}

function rotateLetterWithKey(
  ch: string,
  key: string,
  keyIndex: number,
  decrypt: boolean,
): string {
  if (key.length === 0) {
    return ch;
  }

  const keyCh = key.charAt(keyIndex % key.length);
  let rot = toOrdinal(keyCh) - 1;

  if (decrypt) {
    rot = -rot;
  }

  return rotateLetter(ch, rot);
}

/**
 * Applies a Caesar rotation to every character in the text.
 */
export function caesarRotate(text: string, rotation: number): string {
  const result: string[] = [];
  for (const ch of text) {
    result.push(rotateLetter(ch, rotation));
  }
  return result.join("");
}

/**
 * Returns all 26 Caesar rotations of the text.
 */
export function caesarRotations(text: string): string[] {
  const rotations: string[] = [];
  for (let i = 0; i < ALPHA_LENGTH; i++) {
    rotations.push(caesarRotate(text, i));
  }
  return rotations;
}

/**
 * Encrypts text using the Vigenère cipher with the given key.
 */
export function vigenereEncrypt(text: string, key: string): string {
  const result: string[] = [];
  let keyIndex = 0;

  for (const ch of text) {
    if (isAlpha(ch)) {
      result.push(rotateLetterWithKey(ch, key, keyIndex++, false));
    } else {
      result.push(ch);
    }
  }

  return result.join("");
}

/**
 * Decrypts text using the Vigenère cipher with the given key.
 */
export function vigenereDecrypt(text: string, key: string): string {
  const result: string[] = [];
  let keyIndex = 0;

  for (const ch of text) {
    if (isAlpha(ch)) {
      result.push(rotateLetterWithKey(ch, key, keyIndex++, true));
    } else {
      result.push(ch);
    }
  }

  return result.join("");
}

/**
 * Encrypts text using the Autokey cipher with the given key.
 */
export function autokeyEncrypt(text: string, key: string): string {
  if (key.length < 1) {
    return text;
  }

  const result: string[] = [];
  let keyIndex = 0;
  let fullKey = key;

  for (const ch of text) {
    if (isAlpha(ch)) {
      result.push(rotateLetterWithKey(ch, fullKey, keyIndex++, false));
      fullKey += ch;
    } else {
      result.push(ch);
    }
  }

  return result.join("");
}

/**
 * Decrypts text using the Autokey cipher with the given key.
 */
export function autokeyDecrypt(text: string, key: string): string {
  if (key.length < 1) {
    return text;
  }

  const result: string[] = [];
  let keyIndex = 0;
  let fullKey = key;

  for (const ch of text) {
    if (isAlpha(ch)) {
      const currentLetter = rotateLetterWithKey(ch, fullKey, keyIndex++, true);
      result.push(currentLetter);
      fullKey += currentLetter;
    } else {
      result.push(ch);
    }
  }

  return result.join("");
}

function gcd(a: number, b: number): number {
  while (b !== 0) {
    [a, b] = [b, a % b];
  }
  return Math.abs(a);
}

/** Returns true when `a` is a valid Affine cipher multiplier (coprime with 26). */
export function isValidAffineKey(a: number): boolean {
  return Number.isInteger(a) && a >= 1 && a <= 25 && gcd(a, ALPHA_LENGTH) === 1;
}

/** Returns the modular multiplicative inverse of `a` modulo `m`. */
export function modInverse(a: number, m: number): number {
  if (!Number.isInteger(a) || !Number.isInteger(m) || m <= 0) {
    throw new Error("Expected integer a and positive integer m");
  }
  let oldR = ((a % m) + m) % m;
  let r = m;
  let oldS = 1;
  let s = 0;
  while (r !== 0) {
    const q = Math.floor(oldR / r);
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  if (oldR !== 1) {
    throw new Error(`${a} has no multiplicative inverse modulo ${m}`);
  }
  return ((oldS % m) + m) % m;
}

function mapAffine(text: string, transform: (x: number) => number): string {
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
    const x = code - base;
    result.push(String.fromCharCode(base + transform(x)));
  }
  return result.join("");
}

/** Encrypts text using the Affine cipher: E(x) = (a*x + b) mod 26. */
export function affineEncrypt(text: string, a: number, b: number): string {
  if (!isValidAffineKey(a)) {
    throw new Error(`Invalid affine key: ${a} is not coprime with 26`);
  }
  const offset = ((b % ALPHA_LENGTH) + ALPHA_LENGTH) % ALPHA_LENGTH;
  return mapAffine(text, (x) => (a * x + offset) % ALPHA_LENGTH);
}

/** Decrypts text using the Affine cipher: D(x) = a^-1*(x - b) mod 26. */
export function affineDecrypt(text: string, a: number, b: number): string {
  if (!isValidAffineKey(a)) {
    throw new Error(`Invalid affine key: ${a} is not coprime with 26`);
  }
  const inverse = modInverse(a, ALPHA_LENGTH);
  const offset = ((b % ALPHA_LENGTH) + ALPHA_LENGTH) % ALPHA_LENGTH;
  return mapAffine(
    text,
    (x) => (inverse * (x - offset + ALPHA_LENGTH)) % ALPHA_LENGTH,
  );
}
