# puzzle-lib API Reference

## `puzzle-lib/braille`

Braille encoding, decoding, and stream processing.

```ts
import {
  decodeBrailleStream,
  getBrailleDot,
  lookupBrailleEncoding,
  toggleBrailleDot,
  BrailleDot,
  BrailleEncoding,
} from "puzzle-lib/braille";
```

| Export                            | Type     | Description                                    |
| --------------------------------- | -------- | ---------------------------------------------- |
| `lookupBrailleEncoding(encoding)` | Function | Look up a character by its braille dot pattern |
| `decodeBrailleStream(stream)`     | Function | Decode a stream of braille encodings into text |
| `getBrailleDot(encoding, dot)`    | Function | Check if a specific dot is set in an encoding  |
| `toggleBrailleDot(encoding, dot)` | Function | Toggle a specific dot in an encoding           |
| `BrailleDot`                      | Enum     | Dot positions (e.g., `BrailleDot.UpperLeft`)   |
| `BrailleEncoding`                 | Enum     | Named braille encodings                        |

## `puzzle-lib/cipher`

Caesar, Vigenère, and Autokey cipher operations.

```ts
import {
  autokeyDecrypt,
  autokeyEncrypt,
  caesarRotate,
  caesarRotations,
  isAlpha,
  rotateLetter,
  vigenereDecrypt,
  vigenereEncrypt,
} from "puzzle-lib/cipher";
```

| Export                        | Type     | Description                              |
| ----------------------------- | -------- | ---------------------------------------- |
| `caesarRotate(text, shift)`   | Function | Apply a Caesar cipher shift to text      |
| `caesarRotations(text)`       | Function | Return all 26 Caesar rotations           |
| `rotateLetter(letter, shift)` | Function | Rotate a single letter by a shift amount |
| `vigenereEncrypt(text, key)`  | Function | Encrypt text using the Vigenère cipher   |
| `vigenereDecrypt(text, key)`  | Function | Decrypt text using the Vigenère cipher   |
| `autokeyEncrypt(text, key)`   | Function | Encrypt text using the Autokey cipher    |
| `autokeyDecrypt(text, key)`   | Function | Decrypt text using the Autokey cipher    |
| `isAlpha(char)`               | Function | Check if a character is alphabetic       |

## `puzzle-lib/common`

Shared types used across multiple modules.

```ts
import {
  CharacterImage,
  EncodingCategory,
  EncodingEntry,
  EncodingLookupResult,
  InlineSvg,
} from "puzzle-lib/common";
```

| Export                 | Type  | Description                                                       |
| ---------------------- | ----- | ----------------------------------------------------------------- |
| `EncodingCategory`     | Enum  | Category of an encoding entry (Letter, Number, Punctuation, etc.) |
| `CharacterImage`       | Class | A character with associated image data                            |
| `EncodingEntry`        | Class | An entry in an encoding table                                     |
| `EncodingLookupResult` | Class | Result of an encoding lookup                                      |
| `InlineSvg`            | Class | Inline SVG image data                                             |

## `puzzle-lib/conversion`

Character encoding conversion, ASCII/ordinal tables, and significant figure
rounding.

```ts
import {
  convertCharacter,
  convertString,
  determineCharacterEncoding,
  determineStringEncoding,
  getAsciiTable,
  getOrdinalTable,
  toAscii,
  toOrdinal,
  CharacterEncoding,
  CharacterTableEntry,
  sigFigCeil,
  sigFigFloor,
  sigFigRound,
} from "puzzle-lib/conversion";
```

| Export                             | Type     | Description                                                         |
| ---------------------------------- | -------- | ------------------------------------------------------------------- |
| `convertCharacter(char, from, to)` | Function | Convert a character between encodings                               |
| `convertString(str, from, to)`     | Function | Convert a string between encodings                                  |
| `determineCharacterEncoding(char)` | Function | Determine the encoding of a character                               |
| `determineStringEncoding(str)`     | Function | Determine the encoding of a string                                  |
| `getAsciiTable()`                  | Function | Get the full ASCII lookup table                                     |
| `getOrdinalTable()`                | Function | Get the A=1 ordinal lookup table                                    |
| `toAscii(value)`                   | Function | Convert a value to its ASCII character                              |
| `toOrdinal(value)`                 | Function | Convert a value to its ordinal character                            |
| `CharacterEncoding`                | Enum     | Supported character encodings                                       |
| `CharacterTableEntry`              | Class    | A character table entry with binary, octal, decimal, and hex values |
| `sigFigCeil(value, figures)`       | Function | Ceiling to significant figures                                      |
| `sigFigFloor(value, figures)`      | Function | Floor to significant figures                                        |
| `sigFigRound(value, figures)`      | Function | Round to significant figures                                        |

## `puzzle-lib/matrix`

Matrix helpers for transforming rectangular text grids without mutating input.
Every transformation returns a new array with independent rows. Ragged grids
are rejected with `RangeError` instead of silently dropping cells. Empty
grids are supported. A zero-width matrix transposes to an empty grid.

```ts
import {
  formatMatrix,
  mirrorMatrixH,
  mirrorMatrixV,
  parseMatrix,
  rotateMatrix90,
  rotateMatrix180,
  rotateMatrix270,
  transposeMatrix,
  type Matrix,
} from "puzzle-lib/matrix";

const grid: Matrix = parseMatrix("abc\ndef");
formatMatrix(rotateMatrix90(grid)); // 'da\neb\nfc'
```

| Export                                      | Description                                       |
| ------------------------------------------- | ------------------------------------------------- |
| `rotateMatrix90(grid: Matrix): string[][]`  | Rotate 90° clockwise                              |
| `rotateMatrix180(grid: Matrix): string[][]` | Rotate 180°                                       |
| `rotateMatrix270(grid: Matrix): string[][]` | Rotate 90° counterclockwise                       |
| `transposeMatrix(grid: Matrix): string[][]` | Swap rows with columns                            |
| `mirrorMatrixH(grid: Matrix): string[][]`   | Reverse cells horizontally                        |
| `mirrorMatrixV(grid: Matrix): string[][]`   | Reverse rows vertically                           |
| `parseMatrix(text: string): string[][]`     | Convert text to rows and Unicode code-point cells |
| `formatMatrix(grid: Matrix): string`        | Join cells and rows into multiline text           |

The parsing helper preserves spaces, blank lines, and trailing newlines. It
accepts LF, CRLF, and CR line endings; the formatting helper emits LF. Parsing
and formatting can represent ragged text, but a geometric transformation
requires rows of equal lengths.

## `puzzle-lib/morse`

Morse code encoding, decoding, and manipulation.

```ts
import {
  decodeMorse,
  invertAndReverseMorse,
  invertMorse,
  lookupMorseEncoding,
  morseEncodingToString,
  MORSE_CHARACTER_DIVIDER,
  MORSE_DASH,
  MORSE_DOT,
  MORSE_WORD_DIVIDER,
  parseMorseString,
  reverseMorse,
  MorseEncoding,
} from "puzzle-lib/morse";
```

| Export                            | Type     | Description                                     |
| --------------------------------- | -------- | ----------------------------------------------- |
| `decodeMorse(morse)`              | Function | Decode a morse code string into text            |
| `lookupMorseEncoding(encoding)`   | Function | Look up a character by its morse encoding       |
| `morseEncodingToString(encoding)` | Function | Convert a morse encoding to its dot/dash string |
| `parseMorseString(str)`           | Function | Parse a dot/dash string into a morse encoding   |
| `invertMorse(morse)`              | Function | Swap dots and dashes                            |
| `reverseMorse(morse)`             | Function | Reverse the morse sequence                      |
| `invertAndReverseMorse(morse)`    | Function | Swap dots/dashes and reverse                    |
| `MORSE_DOT`                       | Constant | The dot character used in morse strings         |
| `MORSE_DASH`                      | Constant | The dash character used in morse strings        |
| `MORSE_CHARACTER_DIVIDER`         | Constant | Divider between characters                      |
| `MORSE_WORD_DIVIDER`              | Constant | Divider between words                           |
| `MorseEncoding`                   | Enum     | Named morse encodings                           |

## `puzzle-lib/nato`

NATO phonetic alphabet lookup.

```ts
import {
  lookupNatoPhonetic,
  NATO_ALPHABET,
  NatoCharacter,
} from "puzzle-lib/nato";
```

| Export                     | Type     | Description                                 |
| -------------------------- | -------- | ------------------------------------------- |
| `lookupNatoPhonetic(char)` | Function | Look up the NATO phonetic word for a letter |
| `NATO_ALPHABET`            | Constant | Array of all 26 NATO phonetic entries       |
| `NatoCharacter`            | Class    | A NATO alphabet entry (character + word)    |

## `puzzle-lib/naval-flags`

International naval signal flag lookup.

```ts
import { getNavalFlag, NAVAL_FLAGS } from "puzzle-lib/naval-flags";
```

| Export               | Type     | Description                         |
| -------------------- | -------- | ----------------------------------- |
| `getNavalFlag(char)` | Function | Look up the naval flag for a letter |
| `NAVAL_FLAGS`        | Constant | Array of all 26 naval flag entries  |

## `puzzle-lib/ngrams`

English letter n-gram scoring functions. Data is derived from the Google
Web Trillion Word Corpus (via Peter Norvig's analysis). Uses unigram,
bigram, and trigram frequency tables internally.

```ts
import { scoreText, scoreNextLetter } from "puzzle-lib/ngrams";

// Score how "English-like" a string is (higher = more English-like)
scoreText("hello"); // higher score (more English-like)
scoreText("xqzjk"); // lower score (less English-like)

// Score a letter given preceding context
scoreNextLetter("th", "e"); // trigram score for "the"
scoreNextLetter("t", "h"); // bigram score for "th"
scoreNextLetter("", "e"); // unigram score for "e"
```

| Export                             | Type     | Description                                                                                  |
| ---------------------------------- | -------- | -------------------------------------------------------------------------------------------- |
| `scoreText(text)`                  | Function | Score a string by English n-gram likelihood. Non-letter characters are skipped.              |
| `scoreNextLetter(context, letter)` | Function | Score a letter given preceding context (uses trigram/bigram/unigram based on context length) |

## `puzzle-lib/phone`

Phone keypad (T9) to text conversion using beam search with n-gram scoring.

```ts
import { phoneToText, phoneToLetters, lettersToPhone } from "puzzle-lib/phone";

// Convert phone digits to ranked text candidates
const results = phoneToText("4355");
results[0].text; // 'hell' (top candidate)
results[0].score; // n-gram score

// Get possible letters for a digit
phoneToLetters("2"); // ['a', 'b', 'c']

// Convert text back to phone digits
lettersToPhone("hello"); // '43556'
```

| Export                             | Type     | Description                                                                                                        |
| ---------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `phoneToText(digits, maxResults?)` | Function | Convert digits to ranked text candidates via beam search. `maxResults` defaults to 20 and is clamped to [1, 1000]. |
| `phoneToLetters(digit)`            | Function | Get the letters mapped to a phone digit (2-9)                                                                      |
| `lettersToPhone(text)`             | Function | Convert text to phone digit sequence                                                                               |
| `PhoneResult`                      | Type     | A ranked candidate with `text` and `score`                                                                         |

## `puzzle-lib/pigpen`

Pigpen cipher encoding, decoding, and segment manipulation.

Pigpen uses two grids: cardinal (tic-tac-toe shape, letters A-R) and
intercardinal (X shape, letters S-Z). Encodings are bitmasks of
`PigpenSegment` values. A dot flag distinguishes the second set of
letters in each grid (J-R, W-Z).

```ts
import {
  canTogglePigpenSegment,
  decodePigpenStream,
  hasPigpenSegment,
  isCardinal,
  isIntercardinal,
  lookupPigpenEncoding,
  PigpenEncoding,
  PigpenSegment,
  togglePigpenSegment,
} from "puzzle-lib/pigpen";

// Look up a letter by its encoding
lookupPigpenEncoding(PigpenEncoding.LetterA).exactString; // 'A'

// Toggle segments to build an encoding interactively
let encoding = PigpenEncoding.None;
encoding = togglePigpenSegment(encoding, PigpenSegment.East);
encoding = togglePigpenSegment(encoding, PigpenSegment.South);
lookupPigpenEncoding(encoding).exactString; // 'A'

// Check if a segment can be toggled (prevents mixing cardinal/intercardinal)
canTogglePigpenSegment(encoding, PigpenSegment.NorthEast); // false (cardinal already set)

// Decode a stream of encodings
decodePigpenStream([PigpenEncoding.LetterH, PigpenEncoding.LetterI]); // 'HI'
```

| Export                                      | Type     | Description                                                                     |
| ------------------------------------------- | -------- | ------------------------------------------------------------------------------- |
| `lookupPigpenEncoding(encoding)`            | Function | Look up a character by its pigpen encoding                                      |
| `decodePigpenStream(encodings)`             | Function | Decode an array of pigpen encodings to text                                     |
| `togglePigpenSegment(encoding, segment)`    | Function | Toggle a segment flag; returns unchanged if it would mix cardinal/intercardinal |
| `canTogglePigpenSegment(encoding, segment)` | Function | Check if a segment can be toggled without mixing cardinal/intercardinal         |
| `hasPigpenSegment(encoding, segment)`       | Function | Check if a segment flag is set                                                  |
| `isCardinal(encoding)`                      | Function | Check if encoding uses cardinal (grid) segments                                 |
| `isIntercardinal(encoding)`                 | Function | Check if encoding uses intercardinal (X) segments                               |
| `PigpenEncoding`                            | Enum     | Named pigpen encodings for all 26 letters                                       |
| `PigpenSegment`                             | Enum     | Individual segment flags (North, East, Dot, etc.)                               |

## `puzzle-lib/resistor`

Resistor color code calculator.

```ts
import {
  getResistorDisplayValue,
  getResistorValue,
  ResistorColors,
} from "puzzle-lib/resistor";

// Calculate resistance from color bands using named constants
const value = getResistorValue([
  ResistorColors.Yellow,
  ResistorColors.Violet,
  ResistorColors.Orange, // multiplier
]);
getResistorDisplayValue(value); // '47k'
```

| Export                           | Type     | Description                                           |
| -------------------------------- | -------- | ----------------------------------------------------- |
| `getResistorValue(colors)`       | Function | Calculate resistance from color bands                 |
| `getResistorDisplayValue(value)` | Function | Format a resistance value for display (e.g., "4.7k")  |
| `hasResistorValue(color)`        | Function | Check if a color has a resistance value               |
| `hasResistorTolerance(color)`    | Function | Check if a color has a tolerance value                |
| `INVALID_RESISTOR`               | Constant | Sentinel value for invalid resistor                   |
| `RESISTOR_COLOR_TABLE`           | Constant | Full color code reference table                       |
| `ResistorColors`                 | Constant | Named color constants (e.g., `ResistorColors.Yellow`) |
| `ResistorColor`                  | Type     | A resistor color band entry                           |

## `puzzle-lib/semaphore`

Flag semaphore encoding, decoding, and direction manipulation.

Semaphore encodings are bitmasks of `SemaphoreDirection` values representing
the two flag positions for a character.

```ts
import {
  addSemaphoreDirection,
  decodeSemaphoreStream,
  degreesToSemaphoreDirection,
  directionsToEncoding,
  getEncodingDegrees,
  hasSemaphoreDirection,
  lookupSemaphoreEncoding,
  removeSemaphoreDirection,
  semaphoreDirectionToDegrees,
  SemaphoreDirection,
  SemaphoreEncoding,
} from "puzzle-lib/semaphore";

// Build an encoding from directions (A = flags at SouthWest + South)
const encoding = directionsToEncoding([
  SemaphoreDirection.SouthWest,
  SemaphoreDirection.South,
]);
lookupSemaphoreEncoding(encoding).exactString; // 'A'

// Or use a named encoding directly
lookupSemaphoreEncoding(SemaphoreEncoding.LetterA).exactString; // 'A'

// Decode a stream of encodings
decodeSemaphoreStream([SemaphoreEncoding.LetterH, SemaphoreEncoding.LetterI]); // 'HI'
```

| Export                                    | Type     | Description                                        |
| ----------------------------------------- | -------- | -------------------------------------------------- |
| `lookupSemaphoreEncoding(encoding)`       | Function | Look up a character by its semaphore encoding      |
| `decodeSemaphoreStream(stream)`           | Function | Decode a stream of semaphore encodings into text   |
| `addSemaphoreDirection(encoding, dir)`    | Function | Add a direction to a semaphore encoding            |
| `removeSemaphoreDirection(encoding, dir)` | Function | Remove a direction from a semaphore encoding       |
| `hasSemaphoreDirection(encoding, dir)`    | Function | Check if a direction is set                        |
| `directionsToEncoding(dirs)`              | Function | Convert directions to a semaphore encoding         |
| `degreesToSemaphoreDirection(degrees)`    | Function | Convert degrees to the nearest semaphore direction |
| `semaphoreDirectionToDegrees(dir)`        | Function | Convert a semaphore direction to degrees           |
| `getEncodingDegrees(encoding)`            | Function | Get the degrees for each flag in an encoding       |
| `SemaphoreDirection`                      | Enum     | Flag directions (Up, UpRight, Right, etc.)         |
| `SemaphoreEncoding`                       | Enum     | Named semaphore encodings                          |

## `puzzle-lib/sudoku`

Sudoku solver with support for most popular variants. Includes conflict
checker, exact provable-only solver, human-readable hint engine, and
compact URL codec (6×6 and 9×9).

```ts
import {
  createEmptyPuzzle,
  decodePuzzleFromParam,
  encodePuzzleToParam,
  findConflicts,
  getActiveVariantTags,
  getNextMove,
  isPuzzleSolved,
  solveProvable,
} from "puzzle-lib/sudoku";
import type {
  HintResult,
  SolveProvableResult,
  SudokuPuzzle,
} from "puzzle-lib/sudoku";

const puzzle = createEmptyPuzzle(9);
puzzle.antiKnight = true;
const encoded = encodePuzzleToParam(puzzle);
const decoded = decodePuzzleFromParam(encoded);
const hint = getNextMove(decoded, decoded.givens);
const solved = solveProvable(decoded, decoded.givens);
```

| Export                                                        | Type      | Description                                                                  |
| ------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------- |
| `createEmptyPuzzle(size?)`                                    | Function  | Create a blank 6×6 or 9×9 puzzle (`kropkiMode`/`xvMode` default to `'none'`) |
| `clonePuzzle(puzzle)`                                         | Function  | Deep-clone a `SudokuPuzzle`                                                  |
| `createEmptySolveState(size?)`                                | Function  | Create blank solve state (values, center marks, edge marks, colors)          |
| `cloneSolveState(state)`                                      | Function  | Deep-clone a solve state                                                     |
| `getEffectiveBoard(puzzle, solveState?)`                      | Function  | Merge givens and user-entered values into a flat board array                 |
| `findConflicts(puzzle, board)`                                | Function  | Validate a board against standard and all active variant rules               |
| `hasConflicts(report)`                                        | Function  | Return `true` when any conflict set in a `ConflictReport` is non-empty       |
| `isPuzzleSolved(puzzle, board)`                               | Function  | Return `true` when all cells are valid (`1..size`) with no conflicts         |
| `isKropkiActive(puzzle)` / `isXvActive(puzzle)`               | Function  | Check whether Kropki or XV constraints are actively enabled on a puzzle      |
| `getActiveVariantTags(puzzle)`                                | Function  | Return human-readable tags for enabled variants                              |
| `getVisiblePeers(puzzle, idx, options?)`                      | Function  | Return peer cell indices visible from `idx`                                  |
| `getUnits(size)`                                              | Function  | Return row, column, and box index arrays                                     |
| `getBoxDims(size)`                                            | Function  | Return `{boxRows, boxCols}` for 6×6 (`2×3`) or 9×9 (`3×3`)                   |
| `maxSandwichSum(size)`                                        | Function  | Return maximum possible sandwich sum for a grid size                         |
| `idxOf(row, col, size)` / `rcOf(idx, size)`                   | Function  | Convert between `{row, col}` and flat cell index                             |
| `cellName(idx, size)`                                         | Function  | Format a cell index as `R{row}C{col}` (1-based)                              |
| `boxIndexOf(row, col, size)`                                  | Function  | Return 0-based box index for `(row, col)`                                    |
| `quadrupleCells(row, col, size)`                              | Function  | Return the 4 cell indices surrounding an interior vertex                     |
| `splitLineIntoRegionSegments(line, size)`                     | Function  | Split a cell path into contiguous box segments                               |
| `edgeKey(r1, c1, r2, c2)` / `parseEdgeKey(k, sz)`             | Function  | Build/parse canonical orthogonal edge keys (`h:row,col` / `v:row,col`)       |
| `allOrthogonalEdges(size)`                                    | Function  | List all interior orthogonal edges                                           |
| `satisfiesKropki(a, b, mark, fullMode)`                       | Function  | Check Kropki dot / negative constraint compatibility                         |
| `satisfiesXV(a, b, mark, fullMode)`                           | Function  | Check XV mark / negative constraint compatibility                            |
| `maskToDigits(mask, size?)` / `countBits(mask)`               | Function  | Candidate bitmask helpers                                                    |
| `MOD3_PERMS`                                                  | Constant  | All 6 permutations of `[0, 1, 2]` for modular lines                          |
| `encodePuzzleToParam(puzzle)`                                 | Function  | Compress and Base64URL-encode a puzzle (`1c...` or `1r...`)                  |
| `decodePuzzleFromParam(param)`                                | Function  | Decode a URL parameter string back into a `SudokuPuzzle`                     |
| `solveProvable(puzzle, board, options?)`                      | Function  | Fill only cells identical across all valid solutions (never guesses)         |
| `getNextMove(puzzle, board)`                                  | Function  | Return and explain the simplest logical next move or report board status     |
| `SudokuPuzzle` / `SolveState` / `GridSize`                    | Type      | Core puzzle and solver state types                                           |
| `KropkiMode` / `XvMode` / `KropkiMark` / `XvMark`             | Type      | Kropki and XV mode/mark union types (`'none' \| 'partial' \| 'full'`)        |
| `BoxDims` / `CellCoords` / `EdgeDir` / `EdgeInfo`             | Type      | Grid geometry and edge metadata types                                        |
| `Units` / `VisiblePeersOptions`                               | Interface | Unit groupings and peer lookup options                                       |
| `KillerCage` / `ArrowConstraint` / `QuadrupleConstraint`      | Interface | Variant constraint descriptor interfaces                                     |
| `ConflictReport`                                              | Interface | Structured conflict report across cells, edges, quadruples, and sandwiches   |
| `SolvedCell` / `SolveProvableOptions` / `SolveProvableResult` | Interface | Solver options and result types for `solveProvable`                          |
| `HintType` / `HintResult`                                     | Type      | Result type for `getNextMove`                                                |

## `puzzle-lib/word-search`

Word search grid solver.

```ts
import {
  findWords,
  parseWordSearchGrid,
  WordSearchResult,
  WordSearchDirection,
} from "puzzle-lib/word-search";
import type {
  WordSearchPoint,
  WordSearchOptions,
} from "puzzle-lib/word-search";
```

| Export                      | Type      | Description                                                       |
| --------------------------- | --------- | ----------------------------------------------------------------- |
| `findWords(options)`        | Function  | Find words in a grid, returning their positions                   |
| `parseWordSearchGrid(text)` | Function  | Parse a text grid into a 2D character array                       |
| `WordSearchPoint`           | Interface | A 2D point with x and y coordinates                               |
| `WordSearchResult`          | Class     | A found word with its matched points                              |
| `WordSearchDirection`       | Enum      | Search directions (None, Cardinal, Diagonal, CardinalAndDiagonal) |
| `WordSearchOptions`         | Interface | Options for word search (grid, words, directions)                 |
