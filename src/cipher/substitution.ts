/** Mapping from ciphertext letters to plaintext letters (case-insensitive). */
export type SubstitutionTable = Record<string, string>;

/**
 * Applies a substitution table to text, preserving case and non-alphabetic
 * characters. Letters without an entry in the table are left unchanged.
 */
export function substitutionApply(
  text: string,
  table: SubstitutionTable,
): string {
  const normalized: Record<string, string> = {};
  for (const [from, to] of Object.entries(table)) {
    if (
      from.length === 1 &&
      to.length === 1 &&
      isAlphaChar(from) &&
      isAlphaChar(to)
    ) {
      normalized[from.toUpperCase()] = to.toUpperCase();
    }
  }

  const result: string[] = [];
  for (const ch of text) {
    const replacement = normalized[ch.toUpperCase()];
    if (replacement === undefined || !isAlphaChar(ch)) {
      result.push(ch);
    } else if (ch === ch.toLowerCase()) {
      result.push(replacement.toLowerCase());
    } else {
      result.push(replacement);
    }
  }
  return result.join("");
}

function isAlphaChar(ch: string): boolean {
  return (ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z");
}

/**
 * Parses a bulk substitution table such as "A=X B=Q C=M". Keys and values
 * must be single ASCII letters; entries are separated by whitespace.
 */
export function parseSubstitutionTable(input: string): SubstitutionTable {
  const table: SubstitutionTable = {};
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const match = /^([A-Za-z])=([A-Za-z])$/.exec(token);
    if (match === null) {
      throw new Error(`Invalid substitution entry: ${token}`);
    }
    table[match[1].toUpperCase()] = match[2].toUpperCase();
  }
  return table;
}
