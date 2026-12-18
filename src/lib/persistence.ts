import { readClinicianNotes } from "./clinicianNotes";
import { connectionEdgeKey, isBlendedRating } from "./layout";
import { isPartColor } from "./partColor";
import { GROUP_COLORS } from "./theme";
import { SCHEMA_VERSION, SELF_ID } from "./types";
import type {
  ClinicianNotes,
  Connection,
  GroupColor,
  Part,
  PartGroup,
  PartRole,
  PersistedState,
} from "./types";

/**
 * localStorage persistence for the whole map.
 *
 * Everything here is defensive on the way in and trusting on the way out. The
 * blob is hand-editable, survives across deploys, and is the one input to this
 * app that nobody validated on the way in — so it is checked field by field
 * before it reaches the store. A stale or tampered blob should cost the user
 * their stored map, not crash the app on load.
 */

const STORAGE_KEY = "cairn.map.v1";

/** How long the map must sit still before a write. */
const SAVE_DELAY_MS = 400;

/**
 * The demo page (`demo/index.html`, served at `/demo/` — see
 * `vite.config.ts`) is a second static entry alongside the real app, not a
 * mode the main app can be switched into. It exists so someone can look at
 * the seed map in one tab while their own map stays open in another, so it
 * must never read or write the real map's storage key: doing either would
 * let the two tabs fight over the same blob.
 */
export function isDemoRoute(): boolean {
  return /\/demo\/?$/.test(location.pathname);
}

const ROLES: readonly PartRole[] = [
  "manager",
  "firefighter",
  "exile",
  "unknown",
];

function isString(value: unknown): value is string {
  return typeof value === "string";
}

/** Every `Part` field except `active`, shared with the schema-1 shape below. */
function isPartShapeWithoutActive(part: Record<string, unknown>): boolean {
  return (
    isString(part.id) &&
    isString(part.name) &&
    isString(part.role) &&
    ROLES.includes(part.role as PartRole) &&
    isString(part.description) &&
    Array.isArray(part.feelings) &&
    part.feelings.every(isString) &&
    isString(part.bodyLocation) &&
    isString(part.trigger) &&
    isString(part.positiveIntention) &&
    isString(part.fears) &&
    // Absent on every part saved before the field existed; see `StoredPart`.
    (part.burden === undefined || isString(part.burden)) &&
    isString(part.origins) &&
    isString(part.notes) &&
    isString(part.status) &&
    // Absent on parts saved before it existed; see `StoredPart`.
    readClinicianNotes(part.clinicianNotes) !== null &&
    (part.x === null || typeof part.x === "number") &&
    (part.y === null || typeof part.y === "number") &&
    // Absent on every part saved before personal colours existed; filled in
    // as null by `withPartDefaults`. Present, it must be a real colour.
    (part.color === undefined || part.color === null || isPartColor(part.color))
  );
}

/**
 * A `Part` as it may sit in storage. Fields added after schema 2 arrived
 * without a version bump, so a part saved before one of them simply lacks
 * it. That is not a blob an older build would misread — the same reasoning
 * as `ownerName` in `types.ts` — so each is filled in on the way in
 * (`withPartDefaults`) rather than stranding real maps behind a migration:
 *
 * - `burden`: absent reads as "nothing recorded yet", "".
 * - `blended`: absent reads as "not rated", null.
 * - `clinicianNotes`: absent, or missing single answers (as one saved by
 *   hand may be), reads as "not answered yet" for each missing answer.
 * - `color`: absent reads as "keep the role's colour", null; a valid one is
 *   lowercased, the shape the picker and the swatches use.
 */
type StoredPart = Omit<Part, "burden" | "blended" | "clinicianNotes" | "color"> & {
  burden?: string;
  blended?: number | null;
  clinicianNotes?: unknown;
  color?: string | null;
};

/** A `PersistedState` whose parts may predate the fields above. */
type StoredState = Omit<PersistedState, "parts"> & { parts: StoredPart[] };

/** Absent, null, or a whole number on the scale. Anything else is corrupt. */
function hasValidBlended(part: Record<string, unknown>): boolean {
  return part.blended === undefined || part.blended === null || isBlendedRating(part.blended);
}

function isPart(value: unknown): value is StoredPart {
  if (typeof value !== "object" || value === null) return false;
  const part = value as Record<string, unknown>;
  return (
    isPartShapeWithoutActive(part) &&
    typeof part.active === "boolean" &&
    hasValidBlended(part)
  );
}

/** Schema 1's `Part`, from before `status` split into `status` + `active`. */
type LegacyPart = Omit<StoredPart, "active">;

function isLegacyPart(value: unknown): value is LegacyPart {
  if (typeof value !== "object" || value === null) return false;
  const part = value as Record<string, unknown>;
  return isPartShapeWithoutActive(part) && hasValidBlended(part);
}

function isConnection(value: unknown): value is Connection {
  if (typeof value !== "object" || value === null) return false;
  const connection = value as Record<string, unknown>;
  return (
    isString(connection.id) &&
    isString(connection.sourceId) &&
    isString(connection.targetId) &&
    isString(connection.label)
  );
}

/** Read off the palette itself, so a colour added there is accepted here. */
const GROUP_COLOR_KEYS = Object.keys(GROUP_COLORS) as readonly GroupColor[];

function isGroup(value: unknown): value is PartGroup {
  if (typeof value !== "object" || value === null) return false;
  const group = value as Record<string, unknown>;
  return (
    isString(group.id) &&
    isString(group.name) &&
    isString(group.color) &&
    GROUP_COLOR_KEYS.includes(group.color as GroupColor) &&
    Array.isArray(group.memberIds) &&
    group.memberIds.every(isString)
  );
}

/** Absent is valid — see the field's note in types.ts. */
function hasValidGroups(state: Record<string, unknown>): boolean {
  return (
    state.groups === undefined ||
    (Array.isArray(state.groups) && state.groups.every(isGroup))
  );
}

function isPersistedState(value: unknown): value is StoredState {
  if (typeof value !== "object" || value === null) return false;
  const state = value as Record<string, unknown>;
  return (
    state.schemaVersion === SCHEMA_VERSION &&
    Array.isArray(state.parts) &&
    state.parts.every(isPart) &&
    Array.isArray(state.connections) &&
    state.connections.every(isConnection) &&
    // Absent is valid — see the field's note in types.ts. Only a present-but-
    // wrong-typed value makes the blob unusable.
    (state.ownerName === undefined || isString(state.ownerName)) &&
    hasValidGroups(state)
  );
}

/** Schema 1's `PersistedState`, before `Part.active` existed. */
const LEGACY_SCHEMA_VERSION = 1;

interface LegacyPersistedState {
  schemaVersion: 1;
  parts: LegacyPart[];
  connections: Connection[];
  ownerName?: string;
  groups?: PartGroup[];
}

function isLegacyPersistedState(value: unknown): value is LegacyPersistedState {
  if (typeof value !== "object" || value === null) return false;
  const state = value as Record<string, unknown>;
  return (
    state.schemaVersion === LEGACY_SCHEMA_VERSION &&
    Array.isArray(state.parts) &&
    state.parts.every(isLegacyPart) &&
    Array.isArray(state.connections) &&
    state.connections.every(isConnection) &&
    (state.ownerName === undefined || isString(state.ownerName)) &&
    // Schema 1 predates groups, so a real one never has them; checked anyway
    // because migrateState spreads the whole blob forward.
    hasValidGroups(state)
  );
}

/**
 * A schema-1 part only ever set `status` to "active" to mean what `active`
 * now means, so that's the one value this can recover losslessly: `active`
 * becomes `true` and `status` falls back to "" rather than carrying "active"
 * forward as a status — "active" was never a real point on the
 * emerging/witnessed/unwitnessed differentiation arc (see `types.ts`), and ""
 * renders identically to the old "active" (neither is in `theme.ts`'s
 * low-definition set), so a migrated part looks exactly as it did before.
 * Same fallback `exampleData.ts` uses for its own previously-"active" parts.
 * Every other value — custom text included — was never "active" under the
 * old exact-match check (`App.svelte`'s `activeCount`), so it carries over
 * untouched and `active` comes back `false`.
 */
function migratePart(part: LegacyPart): StoredPart {
  const trimmed = part.status.trim();
  const wasActive = trimmed.toLowerCase() === "active";
  return {
    ...part,
    status: wasActive ? "" : trimmed,
    active: wasActive,
  };
}

function migrateState(state: LegacyPersistedState): StoredState {
  return {
    ...state,
    schemaVersion: SCHEMA_VERSION,
    parts: state.parts.map(migratePart),
  };
}

/**
 * Fill in each field a part saved before it existed lacks; see `StoredPart`.
 * `isPartShapeWithoutActive` has already checked that every part's notes
 * read, so the cast on them drops a null this can't receive.
 */
function withPartDefaults(state: StoredState): PersistedState {
  return {
    ...state,
    parts: state.parts.map((part) => ({
      ...part,
      burden: part.burden ?? "",
      blended: part.blended ?? null,
      clinicianNotes: readClinicianNotes(part.clinicianNotes) as ClinicianNotes,
      color: part.color ? part.color.toLowerCase() : null,
    })),
  };
}

/**
 * Drop connections whose endpoints no longer exist. The app maintains this
 * itself — deleting a part cascades — but a blob edited by hand, or written by
 * an older build, can still name a part that isn't there, and a dangling
 * endpoint would silently vanish from the diagram rather than announce itself.
 */
function withResolvableConnections(state: PersistedState): PersistedState {
  const ids = new Set(state.parts.map((part) => part.id));
  const resolves = (id: string): boolean => id === SELF_ID || ids.has(id);
  // A pair may hold one connection per direction, so this dedupes on the
  // directed key and leaves a legitimate reverse edge alone. Only an exact
  // repeat of the same direction is dropped — a hand-edited blob, or one
  // written under the older unordered rule, can still carry those, and a
  // repeat is unusable rather than merely untidy since the two connectors bow
  // identically and sit on top of each other. The first one wins.
  const seen = new Set<string>();

  return {
    ...state,
    connections: state.connections.filter((connection) => {
      if (!resolves(connection.sourceId) || !resolves(connection.targetId)) {
        return false;
      }
      if (connection.sourceId === connection.targetId) return false;
      const key = connectionEdgeKey(connection.sourceId, connection.targetId);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  };
}

/**
 * Drop group members that aren't parts, and a member listed twice. Same
 * reasoning as `withResolvableConnections`: the app keeps membership tidy
 * itself, but a hand-edited or older blob may not have, and a dangling id
 * would sit in the group invisibly forever. A group emptied by this stays —
 * an empty group is still something someone named.
 */
function withResolvableGroups(state: PersistedState): PersistedState {
  if (state.groups === undefined) return state;
  const ids = new Set(state.parts.map((part) => part.id));
  return {
    ...state,
    groups: state.groups.map((group) => ({
      ...group,
      memberIds: [...new Set(group.memberIds)].filter((id) => ids.has(id)),
    })),
  };
}

/**
 * Lowercase every feeling. `FeelingsMultiSelect` normalizes new feelings the
 * same way, but a blob written before that existed, or hand-edited, can still
 * carry "Anxious" and "anxious" as if they were two different feelings —
 * `feelingCounts` would then show both, splitting one tag's count in two. The
 * `Set` also collapses a part that already held both spellings into one.
 */
function withNormalizedFeelings(state: PersistedState): PersistedState {
  return {
    ...state,
    parts: state.parts.map((part) => ({
      ...part,
      feelings: [...new Set(part.feelings.map((feeling) => feeling.toLowerCase()))],
    })),
  };
}

/**
 * Parse a map out of JSON text, or null when it isn't one.
 *
 * A file the user picked off disk is exactly as untrusted as a hand-edited
 * localStorage blob — more so, since it may have been written by an older
 * build or by hand — so it goes through the same field-by-field checks and the
 * same tidy-up rather than a looser path of its own.
 */
export function parseMap(text: string): PersistedState | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  return readPersistedState(parsed);
}

/**
 * Accepts either the current shape or schema 1 (migrated on the way in), and
 * rejects anything else. Shared by `parseMap` and `loadState` so a restored
 * file and a loaded blob go through the exact same checks.
 */
function readPersistedState(parsed: unknown): PersistedState | null {
  if (isPersistedState(parsed)) {
    return withResolvableGroups(
      withNormalizedFeelings(withResolvableConnections(withPartDefaults(parsed))),
    );
  }
  if (isLegacyPersistedState(parsed)) {
    return withResolvableGroups(
      withNormalizedFeelings(
        withResolvableConnections(withPartDefaults(migrateState(parsed))),
      ),
    );
  }
  return null;
}

/**
 * The stored map, or null when there is nothing usable to load — no blob yet,
 * unreadable storage, unparseable JSON, or a shape that doesn't validate.
 *
 * Returning null for all four is deliberate: from the caller's point of view
 * "no map to restore" is one situation, and the only sensible response to each
 * is the same.
 */
export function loadState(): PersistedState | null {
  if (isDemoRoute()) return null;

  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Private windows and blocked site data throw on access rather than
    // returning null.
    return null;
  }
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  return readPersistedState(parsed);
}

export function saveState(state: PersistedState): void {
  if (isDemoRoute()) return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // A full or unavailable store shouldn't take the app down mid-edit. The
    // in-memory map stays correct; only the durability is lost.
  }
}

let pending: ReturnType<typeof setTimeout> | undefined;

/**
 * Coalesce a burst of edits into one write. Typing in the modal doesn't reach
 * the store, but dragging will (Milestone 5), and that fires continuously.
 */
export function saveStateDebounced(state: PersistedState): void {
  if (isDemoRoute()) return;

  clearTimeout(pending);
  pending = setTimeout(() => saveState(state), SAVE_DELAY_MS);
}
