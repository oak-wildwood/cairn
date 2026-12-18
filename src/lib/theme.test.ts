import { describe, expect, it } from "vitest";
import { isPartColor } from "./partColor";
import { isLowDefinition, PART_COLOR_SWATCHES } from "./theme";

describe("isLowDefinition", () => {
  it("matches the low-definition statuses case-insensitively", () => {
    expect(isLowDefinition("emerging")).toBe(true);
    expect(isLowDefinition("Emerging")).toBe(true);
    expect(isLowDefinition("UNWITNESSED")).toBe(true);
    expect(isLowDefinition("  unwitnessed  ")).toBe(true);
  });

  it("doesn't match a well-defined or empty status", () => {
    expect(isLowDefinition("witnessed")).toBe(false);
    expect(isLowDefinition("")).toBe(false);
    expect(isLowDefinition("active")).toBe(false);
  });
});

describe("PART_COLOR_SWATCHES", () => {
  // Policy guard: every swatch must survive a save and reload, so each one
  // has to pass the same check the loader applies, already lowercased so
  // the picker still recognises it as that swatch after a round trip.
  it("holds only lowercase colours a part can be saved with, all different", () => {
    for (const swatch of PART_COLOR_SWATCHES) {
      expect(isPartColor(swatch.color)).toBe(true);
      expect(swatch.color).toBe(swatch.color.toLowerCase());
    }
    const colors = PART_COLOR_SWATCHES.map((swatch) => swatch.color);
    expect(new Set(colors).size).toBe(colors.length);
  });
});
