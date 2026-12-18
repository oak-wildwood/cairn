/**
 * A part's own colour, chosen by the person, as opposed to its role's.
 *
 * The role accent is the map's default: it is what says "manager" or
 * "exile" at a glance. A personal colour replaces it on that one node only,
 * and only while the legend's "Role colours" switch is off, so the role
 * coding is always one click away. The role itself stays readable either
 * way, from the node's caption and the sector it sits in.
 */
import { PART_COLOR_MUTE, ROLES } from "./theme";
import type { Part } from "./types";

const HEX = /^#[0-9a-f]{6}$/i;

/** Whether a value is a colour a part can carry: "#rrggbb". */
export function isPartColor(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

/**
 * Mix two "#rrggbb" colours, `amount` of the way from `from` to `to`.
 * Lowercase out, whatever case went in.
 */
export function mixHex(from: string, to: string, amount: number): string {
  const channel = (hex: string, index: number): number =>
    parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  return (
    "#" +
    [0, 1, 2]
      .map((index) => {
        const value = Math.round(
          channel(from, index) + (channel(to, index) - channel(from, index)) * amount,
        );
        return value.toString(16).padStart(2, "0");
      })
      .join("")
  );
}

/**
 * The colours a node is drawn in: its own colour when it has one and the
 * map isn't showing role colours, otherwise its role's. The fill always
 * stays the role's, which is dark enough under any accent.
 */
export function nodeAccent(
  part: Pick<Part, "role" | "color">,
  roleColors: boolean,
): { accent: string; accentMuted: string } {
  const role = ROLES[part.role];
  if (roleColors || part.color === null) {
    return { accent: role.accent, accentMuted: role.accentMuted };
  }
  return {
    accent: part.color,
    accentMuted: mixHex(part.color, role.nodeFill, PART_COLOR_MUTE),
  };
}

/** Whether any part on the map has a colour of its own. */
export function hasPersonalColors(parts: readonly Pick<Part, "color">[]): boolean {
  return parts.some((part) => part.color !== null);
}
