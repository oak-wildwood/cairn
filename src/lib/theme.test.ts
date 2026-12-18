import { describe, expect, it } from "vitest";
import { isPartColor } from "./partColor";
import { GROUP_COLORS, isLowDefinition, PART_COLOR_SWATCHES, ROLES, SELF } from "./theme";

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

/** Hue in degrees, 0–360, of a `#RRGGBB` colour. */
function hue(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;
  const raw =
    max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return (raw * 60 + 360) % 360;
}

function hueDistance(a: string, b: string): number {
  const difference = Math.abs(hue(a) - hue(b));
  return Math.min(difference, 360 - difference);
}

/**
 * Guards a documented policy rather than the values themselves (see the
 * comment on `GROUP_COLORS`): a group halo sits right beside a node's
 * role-coloured stroke, so it must never be confusable with a role or with
 * Self, nor two groups with each other.
 */
describe("GROUP_COLORS", () => {
  const MIN_HUE_SEPARATION = 25;
  const groupColors = Object.values(GROUP_COLORS).map((entry) => entry.color);
  const reserved = [...Object.values(ROLES).map((role) => role.accent), SELF.stroke];

  it("measures hue the way the policy means it", () => {
    expect(hue("#FF0000")).toBe(0);
    expect(hue("#00FF00")).toBe(120);
    expect(hue("#0000FF")).toBe(240);
    expect(hueDistance("#FF0000", "#FF00FF")).toBe(60);
  });

  it.each(groupColors)("keeps %s clear of every role accent and Self's gold", (color) => {
    for (const other of reserved) {
      expect(hueDistance(color, other)).toBeGreaterThanOrEqual(MIN_HUE_SEPARATION);
    }
  });

  it("keeps every group colour clear of every other", () => {
    for (const [index, color] of groupColors.entries()) {
      for (const other of groupColors.slice(index + 1)) {
        expect(hueDistance(color, other)).toBeGreaterThanOrEqual(MIN_HUE_SEPARATION);
      }
    }
  });
});
