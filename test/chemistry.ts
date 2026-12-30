import { describe, it, expect } from "vitest";
import {
  ELEMENTS,
  getElementByName,
  getElementByNumber,
  getElementBySymbol,
} from "../src/chemistry/index.js";

describe("chemistry elements", () => {
  it("contains all 118 elements", () => {
    expect(ELEMENTS).toHaveLength(118);
    expect(ELEMENTS.map((e) => e.atomicNumber)).toEqual(
      Array.from({ length: 118 }, (_, i) => i + 1),
    );
  });

  it("looks up elements by number, symbol, and name", () => {
    expect(getElementByNumber(1)?.symbol).toBe("H");
    expect(getElementByNumber(26)?.name).toBe("Iron");
    expect(getElementByNumber(0)).toBeUndefined();
    expect(getElementByNumber(119)).toBeUndefined();

    expect(getElementBySymbol("fe")?.name).toBe("Iron");
    expect(getElementBySymbol(" FE ")?.atomicNumber).toBe(26);
    expect(getElementBySymbol("Xx")).toBeUndefined();

    expect(getElementByName("hydrogen")?.symbol).toBe("H");
    expect(getElementByName("GOLD")?.atomicNumber).toBe(79);
    expect(getElementByName("Unobtainium")).toBeUndefined();
  });

  it("provides element metadata", () => {
    const carbon = getElementBySymbol("C");
    expect(carbon).toEqual({
      atomicNumber: 6,
      symbol: "C",
      name: "Carbon",
      atomicMass: 12.011,
      group: 14,
      period: 2,
      block: "p",
      category: "nonmetal",
    });
    expect(getElementBySymbol("Cl")?.category).toBe("halogen");
    expect(getElementBySymbol("Ne")?.category).toBe("noble gas");
    expect(getElementBySymbol("Fe")?.block).toBe("d");
  });
});
