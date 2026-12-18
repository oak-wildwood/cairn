/**
 * How the reader likes blended ratings drawn on the map: a preference about
 * the view, not part of the map, so it lives under its own key beside the
 * tour's and the mobile notice's rather than in the map blob. A backup of the
 * map doesn't carry it, and restoring one doesn't change it.
 */
import { BLENDED_STYLES } from "./layout";
import type { BlendedStyle } from "./layout";

const STYLE_KEY = "cairn.blended-style.v1";

export const DEFAULT_BLENDED_STYLE: BlendedStyle = "tide";

/** The saved style, or the default when nothing valid is saved or storage can't be read. */
export function loadBlendedStyle(): BlendedStyle {
  try {
    const saved = localStorage.getItem(STYLE_KEY);
    return BLENDED_STYLES.find((style) => style === saved) ?? DEFAULT_BLENDED_STYLE;
  } catch {
    return DEFAULT_BLENDED_STYLE;
  }
}

export function saveBlendedStyle(style: BlendedStyle): void {
  try {
    localStorage.setItem(STYLE_KEY, style);
  } catch {
    // Best-effort: the map just comes back in the default style next visit.
  }
}
