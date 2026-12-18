/**
 * Core domain types for Cairn.
 *
 * `role` and `style` are string-literal unions rather than enums: no runtime
 * footprint, and cleaner under `isolatedModules`. Invalid values are caught at
 * compile time everywhere they're used — the modal form, the filter legend, and
 * connector styling all narrow against the same union.
 */

/**
 * "unknown" is a real, functional role — a part that has been noticed but not
 * yet identified as protector or exile — not a type-level fallback. It is a
 * selectable option in the Add/Edit Part modal. It dims the connectors touching
 * it (`connectionOpacity`); it does not change their dash, which encodes edge
 * kind instead. See the three treatments spelled out in `layout.ts`.
 */
export type PartRole = "manager" | "firefighter" | "exile" | "unknown";

/** The three roles that own an angular sector in the radial layout. */
export type SectorRole = Exclude<PartRole, "unknown">;

/** Derived at render time from the two endpoint ids — never stored. */
export type ConnectionStyle = "solid" | "dashed";

/** The Self node is a valid connection endpoint but is not a `Part`. */
export const SELF_ID = "self";
export type SelfId = typeof SELF_ID;

/** A connection endpoint is either a part's id or the fixed Self node. */
export type EndpointId = string | SelfId;

/**
 * Self has no `PartRole`, but connection styling has to consider both
 * endpoints, so it gets its own endpoint-role tag. Self is never "unknown".
 */
export type EndpointRole = PartRole | SelfId;

/**
 * A point in diagram space. The origin is the Self node at the centre of the
 * canvas, x grows right and y grows down (SVG convention), so a bearing of 0°
 * points at negative y. See `layout.ts`.
 */
export interface Point {
  x: number;
  y: number;
}

/**
 * The field list is taken from IFS practitioner worksheets rather than invented:
 * name, role, description, feelings, body location, trigger, positive intention,
 * fears, origins, notes. `burden` was added later, alongside fears.
 */
export interface Part {
  id: string;
  name: string;
  role: PartRole;
  description: string;
  /** Short tags, e.g. ["exhausted", "sad", "forgotten"]. */
  feelings: string[];
  bodyLocation: string;
  trigger: string;
  positiveIntention: string;
  fears: string;
  /**
   * What the part carries that isn't its own: beliefs, emotions or
   * sensations it took on, often from a painful experience ("I'm too much",
   * a weight in the chest). Multi-line free text. Most often filled in for
   * exiles, but not role-locked: protectors carry burdens too. Separate from
   * `origins`, which is when and how the part formed rather than what it
   * holds.
   */
  burden: string;
  origins: string;
  notes: string;
  /**
   * Free text, e.g. "emerging", "witnessed", "unwitnessed" — how well this
   * part is known/differentiated, not whether it's currently showing up
   * (that's `active`, below). Canonically an exile-work term (witnessing is
   * the step where Self gets to know an exile's story) but left open rather
   * than role-locked: a protector can just as easily be "emerging" before
   * it's understood, and there's no clean word for a well-known protector's
   * equivalent, so an empty string is a legitimate "nothing to report here"
   * for a part this axis doesn't have much to say about.
   */
  status: string;
  /**
   * Whether this part is currently active/blended — showing up this week —
   * independent of role or how well it's known. A manager can be active
   * today, an exile can be active today; a fully "witnessed" exile can be
   * quiet for months. Orthogonal to `status` on purpose: cramming both into
   * one free-text field couldn't express "active and witnessed" at once.
   */
  active: boolean;
  /**
   * A colour the person chose for this part themselves, as "#rrggbb", or
   * null to keep its role's colour. Drawn in place of the role accent on
   * this one node, so the map can be personal; the legend's "Role colours"
   * switch puts the role coding back for the whole map at once.
   */
  color: string | null;
  /**
   * Answers to the "get to know this part" questions, filled in through a
   * step-by-step wizard. See `clinicianNotes.ts` for the questions.
   */
  clinicianNotes: ClinicianNotes;
  /**
   * How blended the part is: how far it has taken over, from 1 (barely —
   * Self is clearly present alongside it) to 10 (fully blended — the part is
   * running the show), or null when it hasn't been rated. A whole number in
   * `BLENDED_MIN`–`BLENDED_MAX` (see `layout.ts`).
   *
   * Kept separate from `active` on purpose, as `active` was split from
   * `status`: `active` is whether the part showed up this week at all, this
   * is how strongly. A part can be active and only lightly blended, and the
   * yes/no flag is still the quick thing to tick on the map.
   */
  blended: number | null;
  /** Manual drag override; null means "use the computed layout position". */
  x: number | null;
  y: number | null;
}

/**
 * What a practitioner would ask a part beyond the worksheet fields. Every
 * answer is free text, and "" means not answered yet. Kept as one object
 * rather than six more top-level `Part` fields so the worksheet and the
 * guided questions stay visibly separate, in the model as in the UI.
 */
export interface ClinicianNotes {
  /** How old the part thinks it is. */
  perceivedAge: string;
  /** How old the person was when the part took on its job. */
  ageWhenStarted: string;
  /** How it feels toward Self. */
  towardSelf: string;
  /** What it would rather do if it didn't have to protect. */
  ratherDo: string;
  /** What it needs. */
  needs: string;
  /** What it looks like. */
  appearance: string;
}

/**
 * A part's contents without its identity — what the add/edit form produces.
 * `x`/`y` ride along so editing preserves a dragged position.
 */
export type PartDraft = Omit<Part, "id">;

export interface Connection {
  id: string;
  sourceId: EndpointId;
  /**
   * Self is a valid endpoint at either end — the original design drew both a
   * Fixer -> Self edge and a Self -> Kid edge.
   */
  targetId: EndpointId;
  /** The relationship, e.g. "protects", "triggers", "soothes". May be empty. */
  label: string;
}

/**
 * A team of parts that work together — several managers guarding the same
 * exile, say. Membership is a list of part ids held on the group rather than
 * a field on each part, so a part can sit in any number of groups and a group
 * can be deleted without touching a single part.
 *
 * Self is never a member: it is not a part, and a group is a claim about how
 * parts relate to one another.
 */
export interface PartGroup {
  id: string;
  name: string;
  /** A key of `theme.ts`'s `GROUP_COLORS`, not a free hex value. */
  color: GroupColor;
  /** `Part.id`s. Deleting a part removes it from every group. */
  memberIds: string[];
}

/** The palette a group's halo is drawn from. See `GROUP_COLORS` in `theme.ts`. */
export type GroupColor = "teal" | "sage" | "violet" | "sky" | "mint";

/** The persisted localStorage blob. */
export interface PersistedState {
  schemaVersion: 2;
  parts: Part[];
  connections: Connection[];
  /**
   * Whose map this is, collected when they start fresh, and shown in the page
   * heading. Optional, and absent on every blob written before it existed.
   *
   * That is why it does not bump `schemaVersion`. The version guards against a
   * blob an older build would *misread*; an added optional field is not that —
   * an old build ignores it, and a new build treats its absence as "not asked
   * yet", which is exactly what an old blob means. Bumping would strand real
   * maps behind a migration for no benefit.
   */
  ownerName?: string;
  /**
   * The map's groups. Optional for the same reason as `ownerName`: an older
   * build ignores it, and its absence means "no groups", which is exactly
   * what every blob written before groups existed means.
   */
  groups?: PartGroup[];
}

export const SCHEMA_VERSION = 2 satisfies PersistedState["schemaVersion"];
