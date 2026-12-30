import { describe, it, expect } from "vitest";
import {
  NAMED_COLORS,
  mixColorsAdditive,
  mixColorsSubtractive,
} from "../src/color/index.js";

describe("color mixing", () => {
  it("mixes additive primaries and secondaries", () => {
    expect(mixColorsAdditive(["Red", "Green"]).name).toBe("Yellow");
    expect(mixColorsAdditive(["Green", "Blue"]).name).toBe("Cyan");
    expect(mixColorsAdditive(["Red", "Blue"]).name).toBe("Magenta");
    expect(mixColorsAdditive(["Red", "Green", "Blue"]).name).toBe("White");
    expect(mixColorsAdditive(["red"]).name).toBe("Red");
    expect(mixColorsAdditive([]).name).toBe("Black");
  });

  it("mixes subtractive primaries and secondaries", () => {
    expect(mixColorsSubtractive(["Magenta", "Yellow"]).name).toBe("Red");
    expect(mixColorsSubtractive(["Cyan", "Yellow"]).name).toBe("Green");
    expect(mixColorsSubtractive(["Cyan", "Magenta"]).name).toBe("Blue");
    expect(mixColorsSubtractive(["Cyan", "Magenta", "Yellow"]).name).toBe(
      "Black",
    );
    expect(mixColorsSubtractive(["cyan"]).name).toBe("Cyan");
    expect(mixColorsSubtractive([]).name).toBe("White");
  });

  it("returns full color records and handles secondary combinations", () => {
    expect(mixColorsAdditive(["Cyan", "Magenta"])).toEqual({
      name: "White",
      hex: "#FFFFFF",
      rgb: [255, 255, 255],
    });
    expect(NAMED_COLORS.red).toEqual({
      name: "Red",
      hex: "#FF0000",
      rgb: [255, 0, 0],
    });
  });

  it("rejects unknown color names", () => {
    expect(() => mixColorsAdditive(["chartreuse"])).toThrow();
    expect(() => mixColorsSubtractive(["not-a-color"])).toThrow();
  });
});
