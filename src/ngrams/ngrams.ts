import { BIGRAM_LOG_PROB, MIN_BIGRAM_LOG_PROB } from "./bigrams.js";
import { TRIGRAM_LOG_PROB, MIN_TRIGRAM_LOG_PROB } from "./trigrams.js";
import { UNIGRAM_LOG_PROB, MIN_UNIGRAM_LOG_PROB } from "./unigrams.js";

function isLetter(c: string): boolean {
  return c >= "a" && c <= "z";
}

/**
 * Returns the unigram log-probability for a single letter.
 */
function scoreUnigram(a: string): number {
  return UNIGRAM_LOG_PROB[a.toLowerCase()] ?? MIN_UNIGRAM_LOG_PROB;
}

/**
 * Returns the bigram log-probability for a pair of letters.
 */
function scoreBigram(a: string, b: string): number {
  const key = (a + b).toLowerCase();
  return BIGRAM_LOG_PROB[key] ?? MIN_BIGRAM_LOG_PROB;
}

/**
 * Returns the trigram log-probability for three letters.
 */
function scoreTrigram(a: string, b: string, c: string): number {
  const key = (a + b + c).toLowerCase();
  return TRIGRAM_LOG_PROB[key] ?? MIN_TRIGRAM_LOG_PROB;
}

/**
 * Scores adding a new letter given the preceding context.
 * Uses the highest available n-gram: trigram if 2+ prior chars,
 * bigram if 1 prior char, unigram if starting fresh.
 */
export function scoreNextLetter(context: string, letter: string): number {
  const len = context.length;
  if (len >= 2) {
    return scoreTrigram(context[len - 2], context[len - 1], letter);
  } else if (len === 1) {
    return scoreBigram(context[0], letter);
  }
  return scoreUnigram(letter);
}

/**
 * Scores a complete text string by summing n-gram log-probabilities.
 * Uses unigram for the first character, bigram for the second,
 * and trigrams for all subsequent characters. Non-letter characters
 * are skipped. Input is normalized to lowercase once before scoring.
 */
export function scoreText(text: string): number {
  const lower = text.toLowerCase();
  const letters: string[] = [];
  for (const c of lower) {
    if (isLetter(c)) {
      letters.push(c);
    }
  }
  if (letters.length === 0) return 0;
  let score = UNIGRAM_LOG_PROB[letters[0]] ?? MIN_UNIGRAM_LOG_PROB;
  for (let i = 1; i < letters.length; i++) {
    if (i >= 2) {
      const key = letters[i - 2] + letters[i - 1] + letters[i];
      score += TRIGRAM_LOG_PROB[key] ?? MIN_TRIGRAM_LOG_PROB;
    } else {
      const key = letters[i - 1] + letters[i];
      score += BIGRAM_LOG_PROB[key] ?? MIN_BIGRAM_LOG_PROB;
    }
  }
  return score;
}

/** Counts overlapping n-grams of letters in text (case-insensitive, non-letters ignored). */
export function countNgrams(text: string, n: number): Map<string, number> {
  if (!Number.isInteger(n) || n < 1) {
    throw new Error("n must be a positive integer");
  }
  const letters: string[] = [];
  for (const c of text.toLowerCase()) {
    if (isLetter(c)) {
      letters.push(c);
    }
  }
  const counts = new Map<string, number>();
  for (let i = 0; i + n <= letters.length; i++) {
    const gram = letters.slice(i, i + n).join("");
    counts.set(gram, (counts.get(gram) ?? 0) + 1);
  }
  return counts;
}

/** Returns n-gram occurrences as percentages (0-100) of all n-grams in text. */
export function ngramFrequencies(text: string, n: number): Map<string, number> {
  const counts = countNgrams(text, n);
  let total = 0;
  for (const count of counts.values()) {
    total += count;
  }
  const frequencies = new Map<string, number>();
  if (total === 0) {
    return frequencies;
  }
  for (const [gram, count] of counts) {
    frequencies.set(gram, (count / total) * 100);
  }
  return frequencies;
}

/** Converts a log10-probability from the n-gram tables into a percentage. */
export function logProbToPercent(logProb: number): number {
  return Math.pow(10, logProb) * 100;
}

/** English unigram frequencies in percent, derived from the unigram log-prob table. */
export const ENGLISH_LETTER_FREQ: Readonly<Record<string, number>> =
  Object.fromEntries(
    Object.entries(UNIGRAM_LOG_PROB).map(([letter, logProb]) => [
      letter,
      logProbToPercent(logProb),
    ]),
  );
