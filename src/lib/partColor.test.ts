import { describe, expect, it } from "vitest";
import { hasPersonalColors, isPartColor, mixHex, nodeAccent } from "./partColor";
import { makePart } from "./testParts";
import { PART_COLOR_MUTE, ROLES } from "./theme";

describe("isPartColor", () => {
  it("accepts a six-digit hex colour in either case", () => {
    expect(isPartColor("#f08a7e")).toBe(true);
    expect(isPartColor("#F08A7E")).toBe(true);
  });

  it("rejects anything else", () => {
    for (const value of ["f08a7e", "#f08", "#f08a7e0", "#g08a7e", "red", "", null, 3]) {
      expect(isPartColor(value)).toBe(false);
    }
    // Anchored at both ends, not just somewhere in the string.
    expect(isPartColor("x#f08a7e")).toBe(false);
    expect(isPartColor("#f08a7ex")).toBe(false);
    // Only a string: something that merely prints as a colour isn't one.
    expect(isPartColor({ toString: () => "#f08a7e" })).toBe(false);
  });
});

describe("mixHex", () => {
  it("returns the first colour at 0 and the second at 1", () => {
    expect(mixHex("#ff0000", "#0000ff", 0)).toBe("#ff0000");
    expect(mixHex("#ff0000", "#0000ff", 1)).toBe("#0000ff");
  });

  it("mixes each channel on its own, rounding, and pads to two digits", () => {
    expect(mixHex("#ff8000", "#000000", 0.5)).toBe("#804000");
    expect(mixHex("#102030", "#000000", 0.9)).toBe("#020305");
  });

  it("lowercases whatever case went in", () => {
    expect(mixHex("#FFAA00", "#FFAA00", 0.3)).toBe("#ffaa00");
  });
});

describe("nodeAccent", () => {
  const coloured = makePart({ role: "exile", color: "#5cc8b0" });

  it("draws a part in its own colour, muted toward its fill", () => {
    expect(nodeAccent(coloured, false)).toEqual({
      accent: "#5cc8b0",
      accentMuted: mixHex("#5cc8b0", ROLES.exile.nodeFill, PART_COLOR_MUTE),
    });
  });

  it("puts the role colour back while the map shows role colours", () => {
    expect(nodeAccent(coloured, true)).toEqual({
      accent: ROLES.exile.accent,
      accentMuted: ROLES.exile.accentMuted,
    });
  });

  it("keeps the role colour for a part with no colour of its own", () => {
    expect(nodeAccent(makePart({ role: "firefighter", color: null }), false)).toEqual({
      accent: ROLES.firefighter.accent,
      accentMuted: ROLES.firefighter.accentMuted,
    });
  });
});

describe("hasPersonalColors", () => {
  it("is true only once some part has a colour", () => {
    expect(hasPersonalColors([])).toBe(false);
    expect(hasPersonalColors([makePart(), makePart()])).toBe(false);
    expect(hasPersonalColors([makePart(), makePart({ color: "#5cc8b0" })])).toBe(true);
  });
});
