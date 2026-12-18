import type { GroupColor, PartRole, SectorRole } from "./types";

// Stryker disable all: design constants. A mutant that changes one can only be
// killed by a test asserting the value equals its own copy, which proves
// nothing. Only the logic further down is mutated; see stryker.config.mjs.

/**
 * The Nocturnal palette and type tokens. **This file is the design spec.**
 *
 * These values came from a Nocturnal comp that was never checked in and is not
 * part of this project any more, so there is nothing left to diff against and
 * nothing to go and re-measure: what is written here *is* the design, and it is
 * the tie-breaker in any visual disagreement.
 *
 * The DERIVED marker is therefore about provenance, not about a file you could
 * open. An unmarked value was settled by the original Nocturnal design — treat
 * it as considered, and change it only deliberately. A DERIVED value was
 * reasoned out here for something that design never covered, and its comment
 * carries the reasoning; those are open to revisit on their merits.
 *
 * The original artwork was laid out on a 900x1100 page, which was illustrative
 * of relative layout only — the live diagram sizes to the viewport — so
 * coordinates were never copied verbatim. Colors, gradient stops, filter
 * deviations, stroke widths and type were.
 */

/* -------------------------------------------------------------------------- */
/* Background                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * radialGradient #bgGrad. The source artwork declared it in objectBoundingBox
 * units (cx 50%, cy 40%, r 80% of its 900x1100 page); here it is pinned to user
 * space instead, so the wash keeps the same geometry no matter how wide the
 * viewport makes the backdrop rect. The centre is that artwork's (450, 440)
 * expressed as an offset from Self.
 */
export const BACKGROUND_GRADIENT = {
  cx: 0,
  cy: -160,
  r: 800,
  stops: [
    { offset: "0%", color: "#20263A" },
    { offset: "55%", color: "#171A28" },
    { offset: "100%", color: "#0B0C12" },
  ],
} as const;

/**
 * The backdrop rect is drawn far larger than the viewBox so the gradient still
 * covers the canvas at any aspect ratio, instead of leaving bars at the sides.
 */
export const BACKDROP = { x: -1500, y: -1500, size: 3000 } as const;

/** Star field: fill #F4F1E8, radii 1.2–1.6, opacity 0.3–0.5. */
export const STAR_COLOR = "#F4F1E8";

/* -------------------------------------------------------------------------- */
/* Filters                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * filter #glow — feGaussianBlur stdDeviation 3, merged *under* SourceGraphic.
 * Region is -60%/220% so the bloom isn't clipped.
 */
export const GLOW_FILTER = {
  stdDeviation: 3,
  region: { x: "-60%", y: "-60%", width: "220%", height: "220%" },
} as const;

/** filter #softBlur — the nebula washes. */
export const SOFT_BLUR_FILTER = {
  stdDeviation: 46,
  region: { x: "-100%", y: "-100%", width: "300%", height: "300%" },
} as const;

/* -------------------------------------------------------------------------- */
/* Self                                                                        */
/* -------------------------------------------------------------------------- */

export const SELF = {
  /** radialGradient #selfGlowN, painted on a circle of r = 140 (2.06x the node). */
  glowStops: [
    { offset: "0%", color: "#F6E7C4", opacity: 0.95 },
    { offset: "45%", color: "#E8C98C", opacity: 0.3 },
    { offset: "100%", color: "#E8C98C", opacity: 0 },
  ],
  glowRadiusRatio: 140 / 68,
  radius: 68,
  fill: "#161A28",
  stroke: "#E8C98C",
  strokeWidth: 1.4,
  labelColor: "#F6E7C4",
  labelSize: 24,
} as const;

/* -------------------------------------------------------------------------- */
/* Roles                                                                       */
/* -------------------------------------------------------------------------- */

export interface RoleTokens {
  /** Node stroke and the connection color when this role is the source. */
  readonly accent: string;
  /** Dimmed accent for the meta caption under a low-definition node. */
  readonly accentMuted: string;
  /** The sector caption around the canvas edge — its own desaturated tone. */
  readonly sectorLabel: string;
  /** Filter-pill label text, tinted toward the role. */
  readonly pillText: string;
  readonly nodeFill: string;
  /** The nebula wash marking this role's sector. */
  readonly wash: { readonly color: string; readonly opacity: number };
}

export const ROLES: Readonly<Record<PartRole, RoleTokens>> = {
  manager: {
    accent: "#8FA3E3",
    pillText: "#B9BEDA",
    // DERIVED: the source design has no low-definition manager node, so there
    // is no muted manager accent to inherit. Matched to the shift it applies for
    // firefighter (#E38F6B -> #C1876E) and exile (#D9A0C9 -> #B87BB0).
    accentMuted: "#7C8BC4",
    sectorLabel: "#8A93C4",
    nodeFill: "#1A1F30",
    wash: { color: "#5A6BC0", opacity: 0.2 },
  },
  firefighter: {
    accent: "#E38F6B",
    pillText: "#E0B9A6",
    accentMuted: "#C1876E",
    sectorLabel: "#D9997A",
    nodeFill: "#1A1F30",
    wash: { color: "#C97A50", opacity: 0.18 },
  },
  exile: {
    accent: "#D9A0C9",
    pillText: "#DEBFD6",
    accentMuted: "#B87BB0",
    sectorLabel: "#C592BB",
    nodeFill: "#221B26",
    wash: { color: "#B87BB0", opacity: 0.18 },
  },
  // DERIVED: the source design shows no "unknown" part. A neutral lavender-grey already
  // in the palette (the eyebrow tone) reads as "noticed but not yet identified"
  // without claiming one of the three sector hues. See PLAN.md's open question.
  unknown: {
    accent: "#9AA0C0",
    pillText: "#C2C6D8",
    accentMuted: "#7E839C",
    sectorLabel: "#9AA0C0",
    nodeFill: "#1A1F30",
    wash: { color: "#9AA0C0", opacity: 0.12 },
  },
};

/**
 * DERIVED: the source design colours every part by its role. These are the
 * swatches offered when someone gives a part a colour of their own. Chosen
 * to sit well on the night background at the same brightness as the role
 * accents, and spread round the wheel so ten parts can all look different.
 * Any other colour can still be picked with the custom picker; these are
 * just good starting points.
 */
export const PART_COLOR_SWATCHES: readonly { readonly color: string; readonly label: string }[] = [
  { color: "#f08a7e", label: "Coral" },
  { color: "#e8b04b", label: "Amber" },
  { color: "#e3d56f", label: "Lemon" },
  { color: "#9ed46b", label: "Lime" },
  { color: "#5cc8b0", label: "Teal" },
  { color: "#6eb6f0", label: "Sky" },
  { color: "#8c8cf0", label: "Indigo" },
  { color: "#b98af0", label: "Violet" },
  { color: "#f08ac0", label: "Rose" },
  { color: "#c8ccd8", label: "Silver" },
];

/**
 * DERIVED: how far a personal colour is mixed toward the node's fill for a
 * low-definition ("emerging" / "unwitnessed") part, standing in for the
 * hand-picked `accentMuted` each role has. Those darken their accent's red
 * channel by 16-18% of the way to the fill (manager #8FA3E3 to #7C8BC4,
 * firefighter #E38F6B to #C1876E), so 0.17 dims a personal colour by about
 * as much. The roles also desaturate a little; a plain mix doesn't, which
 * keeps a chosen colour recognisable.
 */
export const PART_COLOR_MUTE = 0.17;

/** Only the three sector roles get a nebula wash and an edge caption. */
export const SECTOR_ROLES: readonly SectorRole[] = [
  "manager",
  "firefighter",
  "exile",
];

/**
 * The live diagram's coordinate space puts Self at the origin. These are the
 * source artwork's canvas-region coordinates (its y 230–1000 band, between the two
 * hairline rules) re-expressed as offsets from Self at (450, 600).
 */
export const VIEWBOX = { x: -450, y: -370, width: 900, height: 770 } as const;

/**
 * DERIVED: range and step for the canvas zoom controls. The source design is
 * a static render with no interactive zoom, so it says nothing about how far
 * in or out the diagram should go.
 *
 * min 0.5 / max 2.5 gives roughly a 5x range — enough to pull back on a
 * small map or lean into a crowded sector without landing on a scale so
 * extreme the fixed radial layout stops reading as itself. step 1.25 (25%
 * per click) is coarse enough that a handful of clicks covers the whole
 * range, fine enough that one click never jumps past a useful stop.
 */
export const ZOOM = { min: 0.5, max: 2.5, step: 1.25 } as const;

/**
 * DERIVED: how much one wheel/trackpad tick moves the zoom. `ZOOM.step`
 * above is sized for a discrete button click; a wheel or trackpad instead
 * reports a continuous `deltaY` whose scale depends on the input device and
 * the browser's `deltaMode` — a mouse notch is typically ±100, a trackpad's
 * two-finger scroll or pinch is much finer-grained. These multipliers (one
 * per `deltaMode`) convert that raw delta into the same felt zoom speed as a
 * button press, rather than leaping across the whole range on one tick or
 * barely moving at all.
 */
export const WHEEL_ZOOM = { pixel: 0.002, line: 0.05, page: 1 } as const;

/** Nebula wash marking each sector, in Self-centred diagram space. */
export const WASH_GEOMETRY: Readonly<
  Record<SectorRole, { cx: number; cy: number; rx: number; ry: number }>
> = {
  manager: { cx: -190, cy: -160, rx: 250, ry: 215 },
  firefighter: { cx: 210, cy: -180, rx: 250, ry: 215 },
  exile: { cx: -20, cy: 240, rx: 270, ry: 195 },
};

/** The sector captions, in Self-centred diagram space. */
export const SECTOR_LABEL_POSITIONS: Readonly<
  Record<SectorRole, { x: number; y: number; anchor: "start" | "middle" | "end" }>
> = {
  manager: { x: -320, y: -300, anchor: "start" },
  firefighter: { x: 320, y: -300, anchor: "end" },
  exile: { x: 0, y: 365, anchor: "middle" },
};

/**
 * The star field, restricted to the stars that fall inside the canvas
 * region and re-expressed in Self-centred diagram space.
 */
export const STARS: readonly {
  x: number;
  y: number;
  r: number;
  opacity: number;
}[] = [
  { x: -300, y: -340, r: 1.2, opacity: 0.35 },
  { x: 370, y: -320, r: 1.2, opacity: 0.3 },
  { x: 90, y: -330, r: 1.2, opacity: 0.3 },
  { x: -380, y: 0, r: 1.4, opacity: 0.4 },
  { x: 390, y: 40, r: 1.4, opacity: 0.4 },
  { x: -250, y: 150, r: 1.2, opacity: 0.3 },
  { x: -330, y: 320, r: 1.6, opacity: 0.4 },
  { x: 350, y: 350, r: 1.2, opacity: 0.3 },
];

/* -------------------------------------------------------------------------- */
/* Part nodes                                                                  */
/* -------------------------------------------------------------------------- */

export const NODE = {
  /**
   * DERIVED: the source design's node radii vary 42–56 with nothing in the data model to
   * drive the difference (it tracks neither role nor status), so the live
   * diagram uses one radius near their mean.
   */
  radius: 46,
  /** A fully-defined part: solid stroke, glow filter. */
  strokeWidth: 1.8,
  /** A low-definition part ("emerging"/"unwitnessed"): dashed, thinner, no glow. */
  mutedStrokeWidth: 1.3,
  mutedDashArray: "3 4",
  mutedOpacity: 0.85,
  labelColor: "#EDEAE0",
  mutedLabelColor: "#C9C6BC",
  labelSize: 13.5,
  /** Long names shrink to stay inside the circle rather than spilling over. */
  minLabelSize: 11,
  /** Usable label width across the circle, allowing for the curve at the edges. */
  labelWidth: 82,
  /** Rough advance width of a Manrope glyph, as a fraction of font size. */
  glyphWidthRatio: 0.5,
  /** The "ROLE · STATUS" caption beneath the circle. */
  metaSize: 10.5,
  metaLetterSpacing: 1.5,
  /** Distance from node centre to the meta caption baseline. */
  metaOffset: 63,
  lineHeight: 17,
} as const;

// Stryker restore all

/**
 * Statuses that render as a low-definition node — dashed stroke, no glow,
 * dimmed label. Matched case-insensitively because `status` is free text.
 */
const LOW_DEFINITION_STATUSES: readonly string[] = ["emerging", "unwitnessed"];

export function isLowDefinition(status: string): boolean {
  return LOW_DEFINITION_STATUSES.includes(status.trim().toLowerCase());
}

// Stryker disable all: design constants again, as at the top of the file.

/**
 * DERIVED: the source design is a static render with no interaction, so it has no
 * connection handles, no drop-target highlight and no connector labels. These
 * are sized against the node geometry above — a handle reads as an
 * affordance on a 46px node without competing with it.
 */
export const HANDLE = {
  radius: 5.5,
  /** Ring drawn around a node the pointer could drop a connection onto. */
  dropTargetRadius: 9,
  dropTargetWidth: 1.6,
  /** Handles fade rather than pop, so hovering across a node isn't strobing. */
  fadeMs: 120,
} as const;

/**
 * DERIVED: no equivalent in the source design. A circular checkbox — same
 * checked/unchecked idea as the modal's "Active this week" control, drawn to
 * match the node's own geometry instead of a form field. Sized a little
 * larger than `HANDLE` because, unlike a handle, this stays visible and
 * clickable at rest rather than only appearing under a hovering pointer that
 * has already found the node; `hitRadius` widens the actual click target
 * past the drawn circle so a small badge doesn't also have to be a precise one.
 */
export const ACTIVE_TOGGLE = {
  radius: 7,
  hitRadius: 11,
  strokeWidth: 1.5,
  /** A short checkmark, centred on the badge's own local origin. */
  checkPath: "M -3.2 0.2 L -1 2.4 L 3.4 -2.8",
  checkStrokeWidth: 1.4,
} as const;

/**
 * DERIVED: no equivalent in the source design. The "how blended" rating, in
 * the two ways a person can choose to see it on the map (`BlendedStyle`).
 *
 * Tide, the default: the part's circle fills with its own colour from the
 * bottom up as it blends, as if the part were flooding the space Self would
 * hold. It tints the node's fill, under the name, so the opacity keeps the
 * label readable at 10 and the role's own fill visible above the water line.
 * The inset keeps the water inside the stroke rather than thickening it.
 *
 * Constellation: ten small dots along the inside bottom of the circle, the
 * rating lighting that many. The one way the exact number can be counted off
 * a printed map. Lit dots are the star-field white (`STAR_COLOR`), so they
 * read as small stars against the node; unlit ones are faint
 * role colour, so all ten always show where the scale ends. The arc stays
 * below the label's two lines and clear of the active badge.
 *
 * Both are absent while a part is unrated, since an empty tide or ten unlit
 * dots would read as a rating.
 */
export const BLENDED_TIDE = {
  inset: 0.9,
  opacity: 0.42,
} as const;

export const BLENDED_CONSTELLATION = {
  /** Inside enough that the right-most dot clears the active badge at 135°. */
  ringRadius: 32,
  /** Bearing of the first (left-most) dot; the rest run clockwise-back to the right. */
  fromDeg: 230,
  spanDeg: 100,
  litRadius: 2.1,
  unlitRadius: 1.6,
  litColor: STAR_COLOR,
  unlitOpacity: 0.35,
} as const;

/* -------------------------------------------------------------------------- */
/* Connections                                                                 */
/* -------------------------------------------------------------------------- */

export const CONNECTION = {
  solidWidth: 1.8,
  solidOpacity: 0.85,
  dashedWidth: 1.6,
  dashedOpacity: 0.75,
  /** Connector dashes are dotted, not the node stroke's "3 4". */
  dashArray: "1 6",
  /**
   * How far a connector bows off its chord, as a fraction of chord length.
   * The source design's quadratic control points sit 0.07–0.17 off the chord; this is
   * the middle of that range.
   */
  bowRatio: 0.12,
  /** DERIVED: the source design draws no connector labels; this matches the node meta. */
  labelSize: 10.5,
  labelColor: "#C6C9DA",
  /** Padding behind a label so it doesn't sit directly on its own line. */
  labelPadX: 5,
  labelPadY: 3,
  /** A connector with Self as its source takes Self's gold. */
  selfColor: "#E8C98C",
  selfWidth: 2,
  selfOpacity: 0.9,
  /**
   * DERIVED: extra bow, as a fraction of chord, applied to a connector whose
   * pair also holds the reverse edge. Without it the two draw as one arc — see
   * the derivation in `layout.ts`'s `connectorCurve`. 0.09 against a
   * `bowRatio` of 0.12 splits them roughly 0.21/0.03 off the chord: far enough
   * apart that neither label touches the other, while the inner arc still
   * reads as a curve rather than a straight line.
   */
  reciprocalSpread: 0.09,
  /**
   * DERIVED: the source design draws no arrowheads, and connectors here don't get one
   * either — except on a reciprocal pair, where two arcs run between the same
   * nodes and nothing else says which way either runs. Measured in
   * stroke-widths so the head stays proportional to the line it caps.
   */
  arrowSize: 6,
} as const;

/**
 * Every colour a connector can take, keyed so a connector and its arrowhead
 * `<marker>` can name the same one. Markers can't inherit their line's stroke
 * portably, so each colour gets its own marker and connectors pick theirs by
 * key rather than by hex.
 */
export const CONNECTOR_COLORS = {
  self: CONNECTION.selfColor,
  manager: ROLES.manager.accent,
  firefighter: ROLES.firefighter.accent,
  exile: ROLES.exile.accent,
  unknown: ROLES.unknown.accent,
} as const;

export type ConnectorColorKey = keyof typeof CONNECTOR_COLORS;

/* -------------------------------------------------------------------------- */
/* Text and chrome                                                             */
/* -------------------------------------------------------------------------- */

export const FONTS = {
  display: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
  ui: "'Manrope', ui-sans-serif, system-ui, -apple-system, sans-serif",
} as const;

export const TEXT = {
  /** Headings and the strongest body text. */
  primary: "#F1EEE7",
  /** Node labels, pill labels, "6 parts". */
  bright: "#EDEAE0",
  muted: "#8A8FA8",
  /** The letterspaced eyebrow above the title. */
  eyebrow: "#9AA0C0",
  /** The italic serif footer line. */
  footer: "#C9BFA0",
} as const;

export const CHROME = {
  rule: "#2C3148",
  /** Toolbar buttons. */
  buttonBorder: "#4A5170",
  /** Filter pills, a touch dimmer than the toolbar. */
  pillBorder: "#3A4058",
  pillRadius: 18,
  buttonRadius: 19,
} as const;

export const TYPE_SCALE = {
  eyebrow: { size: 13, letterSpacing: 3, weight: 600 },
  title: { size: 42, weight: 500 },
  count: { size: 16, weight: 600 },
  countMeta: { size: 13 },
  button: { size: 13, weight: 600 },
  pill: { size: 12.5, weight: 600 },
  // DERIVED: the source design's sector labels are 12px; bumped a step for legibility.
  sectorLabel: { size: 13, letterSpacing: 3, weight: 600, opacity: 0.75 },
  footer: { size: 16 },
  /**
   * DERIVED: prose someone actually reads — a dialog's explanation, a
   * screen's intro copy — rather than compact chrome like a button, a
   * label, or a hint. Matches `PartDetailPanel`'s own `.fields dd` (a
   * part's description, trigger, notes, and so on), the one place the
   * original design already had text this long to size. Exposed as the
   * `--body-text-size`/`--body-text-line-height` custom properties on
   * `:root` (see `App.svelte`) so any component reaches it with plain CSS —
   * `font-size: var(--body-text-size)` — with no import or wiring needed.
   */
  bodyText: { size: 14, lineHeight: 1.5 },
} as const;

/* -------------------------------------------------------------------------- */
/* Tour                                                                        */
/* -------------------------------------------------------------------------- */

/**
 * DERIVED: the guided tour is new UI the original design never had reason to
 * cover — a static comp has nothing to onboard anyone into. The scrim reuses
 * the background gradient's own darkest stop (`BACKGROUND_GRADIENT`'s 100%
 * stop, `#0B0C12`) rather than inventing a new near-black, and the spotlight
 * ring borrows Self's gold stroke (`SELF.stroke`) — already the one color in
 * this palette that means "look here" — so a highlighted element reads as an
 * extension of the existing language rather than a new one. 0.7 rather than
 * a heavier value keeps the dimmed map legible as a backdrop while it's
 * being talked about, rather than reading as fully occluded.
 */
export const TOUR = {
  scrimColor: "rgba(11, 12, 18, 0.7)",
  spotlightPadding: 10,
  spotlightRadius: 14,
  spotlightRing: "#E8C98C",
  spotlightRingWidth: 1,
} as const;

/* -------------------------------------------------------------------------- */
/* Filter legend                                                               */
/* -------------------------------------------------------------------------- */

/**
 * DERIVED: how far a part fades when the legend filters it out. The source
 * design is a static render with no filter control, so it says nothing about
 * a filtered-out node.
 *
 * 0.18 is chosen to stay clear of the *other* dimming this diagram already
 * does. `connectionOpacity` multiplies an unsurfaced connector by 0.6, landing
 * it near 0.45–0.51 — a legible line that reads as "this endpoint's role is
 * still unknown". A filter fade has to be unmistakably a different register or
 * it would assert that meaning by accident. At 0.18 a node reads as pushed
 * behind the diagram rather than merely muted.
 *
 * Not zero, because the plan calls for opacity rather than removal: a
 * filtered-out part keeps its slot, so the sectors don't reflow under the
 * filter and nothing appears to move when it clears.
 */
export const FILTER_FADE = 0.18;

/* -------------------------------------------------------------------------- */
/* Groups                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * DERIVED: the source design has no groups. Every hue here is chosen to stay
 * clear of the ones that already mean something on the canvas — the three
 * sector accents (periwinkle, coral, orchid), unknown's lavender-grey and
 * Self's gold — because a halo is drawn right beside a node's role-coloured
 * stroke, and a halo that matched it would read as a second, thicker stroke
 * rather than as a group. That leaves the greens and blue-greens, plus one
 * violet between the manager and exile hues; `theme.test.ts` holds every
 * pair at least `MIN_HUE_SEPARATION` degrees apart. Lightness sits near the
 * role accents' own so no group shouts over the nodes it surrounds.
 */
export const GROUP_COLORS: Readonly<Record<GroupColor, { readonly label: string; readonly color: string }>> = {
  teal: { label: "Teal", color: "#6FC3B2" },
  sage: { label: "Sage", color: "#A6C47F" },
  violet: { label: "Violet", color: "#A98BE3" },
  sky: { label: "Sky", color: "#7CC6E0" },
  mint: { label: "Mint", color: "#8AD69A" },
};

/**
 * DERIVED: the halo drawn around each member of a group — an open arc over
 * the top of the node, like a crown, rather than a full ring. It starts
 * outside everything already drawn round a node: its stroke and connection
 * handles (46), and the selected / drop-target ring (55). It leaves the
 * bottom open (`gapDeg` either side of due south) because the caption sits
 * there, and a ring through it would strike the text out. A part in several
 * groups gets one arc per group, stepping outward by `ringSpacing`; past
 * `maxRings` the arcs start to crowd the neighbouring nodes, so any further
 * groups are listed in the detail panel only.
 *
 * Arcs, not a filled glow: a halo is a separate channel from the node's own
 * stroke, whose dash already means status, and from its glow, which already
 * means "well defined". See AGENTS.md on not overloading a channel.
 */
export const GROUP_HALO = {
  firstRingRadius: 61,
  ringSpacing: 5,
  ringWidth: 3,
  opacity: 0.75,
  maxRings: 3,
  /** Half the open span at the bottom, in degrees either side of 180°. */
  gapDeg: 55,
} as const;

/**
 * DERIVED: hovering a halo (or a group in the legend) lights that team up
 * across the map. The emphasis stays inside the halo's own channel — only
 * the arcs' opacity and width change, never a node's stroke, glow or fill.
 * `hitWidth` is the invisible band over the crown that answers the pointer:
 * one band for all of a part's rings, because rings 5 units apart are too
 * fine to aim at one by one.
 */
export const GROUP_HALO_HOVER = {
  emphasisOpacity: 1,
  emphasisExtraWidth: 1,
  /** Halos not in the highlighted team step back, but stay legible. */
  dimOpacity: 0.25,
  hitWidth: 20,
} as const;

/**
 * DERIVED: the label naming a part's groups, shown above its crown while the
 * halo is hovered or the node has keyboard focus. Type matches the connector
 * labels (`CONNECTION.labelSize`); the surface is the panels' own dark.
 */
export const GROUP_TOOLTIP = {
  fontSize: 11.5,
  lineHeight: 17,
  padX: 9,
  padY: 6,
  dotRadius: 4,
  dotGap: 7,
  /** Clear space between the outermost halo and the label's bottom edge. */
  gap: 6,
  cornerRadius: 6,
  fill: "#12141f",
  stroke: "#3A4058",
  textColor: "#EDEAE0",
} as const;
