export type ColorMixMode = "additive" | "subtractive";

export interface NamedColor {
  name: string;
  hex: string;
  rgb: [number, number, number];
}

function color(
  name: string,
  hex: string,
  rgb: [number, number, number],
): NamedColor {
  return { name, hex, rgb };
}

/** Primary and secondary colors used for additive and subtractive mixing. */
export const NAMED_COLORS: Readonly<Record<string, NamedColor>> = {
  red: color("Red", "#FF0000", [255, 0, 0]),
  green: color("Green", "#00FF00", [0, 255, 0]),
  blue: color("Blue", "#0000FF", [0, 0, 255]),
  cyan: color("Cyan", "#00FFFF", [0, 255, 255]),
  magenta: color("Magenta", "#FF00FF", [255, 0, 255]),
  yellow: color("Yellow", "#FFFF00", [255, 255, 0]),
  white: color("White", "#FFFFFF", [255, 255, 255]),
  black: color("Black", "#000000", [0, 0, 0]),
};

function findColor(rgb: [number, number, number]): NamedColor {
  const match = Object.values(NAMED_COLORS).find(
    (candidate) =>
      candidate.rgb[0] === rgb[0] &&
      candidate.rgb[1] === rgb[1] &&
      candidate.rgb[2] === rgb[2],
  );
  if (match !== undefined) {
    return match;
  }
  const hex = `#${rgb
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
  return color(hex, hex, rgb);
}

function lookup(colorName: string): NamedColor {
  const found = NAMED_COLORS[colorName.toLowerCase()];
  if (found === undefined) {
    throw new Error(`Unknown color: ${colorName}`);
  }
  return found;
}

function mixColors(colors: string[], mode: ColorMixMode): NamedColor {
  const parts = colors.map(lookup);
  const identity: [number, number, number] =
    mode === "additive" ? [0, 0, 0] : [255, 255, 255];
  const rgb = parts.reduce<[number, number, number]>(
    (acc, item) =>
      mode === "additive"
        ? [acc[0] | item.rgb[0], acc[1] | item.rgb[1], acc[2] | item.rgb[2]]
        : [acc[0] & item.rgb[0], acc[1] & item.rgb[1], acc[2] & item.rgb[2]],
    identity,
  );
  return findColor(rgb);
}

/** Mixes named colors by adding light (RGB channels combine with OR). */
export function mixColorsAdditive(colors: string[]): NamedColor {
  return mixColors(colors, "additive");
}

/** Mixes named colors as subtractive paint (RGB channels combine with AND). */
export function mixColorsSubtractive(colors: string[]): NamedColor {
  return mixColors(colors, "subtractive");
}
