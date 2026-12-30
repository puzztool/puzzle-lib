import type { Element } from "./element.js";
import { ELEMENTS } from "./elements.js";

/** Returns the element with the given atomic number, or undefined. */
export function getElementByNumber(atomicNumber: number): Element | undefined {
  return ELEMENTS.find((element) => element.atomicNumber === atomicNumber);
}

/** Returns the element with the given symbol (case-insensitive), or undefined. */
export function getElementBySymbol(symbol: string): Element | undefined {
  const target = symbol.trim().toLowerCase();
  return ELEMENTS.find((element) => element.symbol.toLowerCase() === target);
}

/** Returns the element with the given name (case-insensitive), or undefined. */
export function getElementByName(name: string): Element | undefined {
  const target = name.trim().toLowerCase();
  return ELEMENTS.find((element) => element.name.toLowerCase() === target);
}
