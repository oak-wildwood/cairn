import { trimClinicianNotes } from "./clinicianNotes";
import { fixtureFromQuery } from "./devFixtures";
import { EXAMPLE_CONNECTIONS, EXAMPLE_PARTS } from "./exampleData";
import {
  connectionEdgeKey,
  groupsForPart,
  isBlendedRating,
  survivesFilters,
} from "./layout";
import { loadState } from "./persistence";
import type {
  ClinicianNotes,
  Connection,
  EndpointId,
  GroupColor,
  Part,
  PartDraft,
  PartGroup,
  Point,
  SectorRole,
} from "./types";

/**
 * Read once, at import, so the store is already correct on its first render.
 * Loading inside an effect instead would let the debounced save fire against
 * the seed data first and overwrite a real map before it was ever restored.
 */
const restored = loadState();

/**
 * A generated map named by `?parts=<n>`, for exercising the layout at sizes the
 * six-part sample never reaches. Null in a production build, where the whole
 * module is compiled out.
 *
 * It takes precedence over a stored map but never replaces one: `showingExample`
 * stays true below, so the save effect declines to write and whatever is in
 * localStorage is still there after the query string is removed.
 */
const fixture = fixtureFromQuery();

/** The legend's four filters, as `MapStore.filterSnapshot` captures them. */
export interface FilterSnapshot {
  role: SectorRole | null;
  activeOnly: boolean;
  tags: string[];
  group: string | null;
}

/**
 * The map's shared reactive state.
 *
 * A class rather than a bare `$state` object so the fields stay reassignable
 * across module boundaries — an exported `let` cannot be, and reassignment is
 * how a whole-map replacement (loading a persisted blob) will arrive later.
 *
 * The example data is seeded here for now. It is generic placeholder content,
 * not anyone's real map — see PLAN.md's portfolio note.
 */
class MapStore {
  parts = $state<Part[]>(
    fixture?.parts ?? restored?.parts ?? [...EXAMPLE_PARTS],
  );
  connections = $state<Connection[]>(
    fixture?.connections ?? restored?.connections ?? [...EXAMPLE_CONNECTIONS],
  );

  /**
   * The map's groups, in the order the legend lists them. The sample map has
   * none: grouping is something a person does to their own map.
   */
  groups = $state<PartGroup[]>(fixture ? [] : (restored?.groups ?? []));

  /**
   * Whether what's on screen is still the untouched sample map. A stored map
   * is the user's own by definition, and so is one they have edited — telling
   * someone their own parts are "for demonstration only" would be a lie in
   * exactly the place the app is asking them to be honest.
   *
   * An emptied map stays a real map: absence of a stored blob is what marks
   * the sample, not absence of parts.
   */
  showingExample = $state(fixture !== null || restored === null);

  /**
   * Whose map this is. Empty until someone starts fresh and says — the sample
   * map belongs to nobody, so the heading stays generic while it is on screen.
   */
  ownerName = $state(restored?.ownerName ?? "");

  /**
   * The role the legend is filtering to, or null for "All".
   *
   * View state, not map data: it is deliberately absent from `PersistedState`,
   * so reloading comes back to the whole map rather than to whichever slice
   * was on screen when the tab closed. A filter is a way of looking at a map,
   * not a fact about one.
   */
  activeFilter = $state<SectorRole | null>(null);

  /**
   * Whether the map is drawn in role colours even where a part has a colour
   * of its own. Off by default, so a chosen colour shows; the legend's "Role
   * colours" switch turns it on to read the map by role again.
   *
   * View state, like the filters: absent from `PersistedState`, so a reload
   * shows people's chosen colours again rather than a view they left on.
   */
  showRoleColors = $state(false);

  setShowRoleColors(show: boolean): void {
    this.showRoleColors = show;
  }

  setFilter(filter: SectorRole | null): void {
    this.activeFilter = filter;
  }

  /**
   * Whether the legend's "Active only" toggle is on. Independent of
   * `activeFilter` — a role filter and this can combine, e.g. "active
   * managers" — so it's its own field rather than a fifth `activeFilter`
   * value. View state, not map data, for the same reason `activeFilter` is:
   * a filter is a way of looking at a map, not a fact about one.
   */
  activeOnlyFilter = $state(false);

  toggleActiveOnlyFilter(): void {
    this.activeOnlyFilter = !this.activeOnlyFilter;
  }

  /**
   * The tags the legend is filtering to. Empty means no tag filter. View
   * state, not map data, for the same reason `activeFilter` is: a filter is
   * a way of looking at a map, not a fact about one.
   */
  tagFilter = $state<string[]>([]);

  setTagFilter(tags: string[]): void {
    this.tagFilter = tags;
  }

  /**
   * The group the legend is filtering to, or null for none. View state, not
   * map data, for the same reason `activeFilter` is.
   */
  groupFilter = $state<string | null>(null);

  setGroupFilter(groupId: string | null): void {
    this.groupFilter = groupId;
  }

  /**
   * The four legend filters as they stand, for putting back with
   * `restoreFilters` after something has had to clear them, as the PDF
   * export's "Every part" scope does. Kept here beside the filters so that a
   * fifth filter is added to the snapshot in the same place it is declared,
   * instead of being missed by a caller that lists them one by one.
   */
  filterSnapshot(): FilterSnapshot {
    return {
      role: this.activeFilter,
      activeOnly: this.activeOnlyFilter,
      tags: [...this.tagFilter],
      group: this.groupFilter,
    };
  }

  /** Clear every legend filter at once. */
  clearFilters(): void {
    this.activeFilter = null;
    this.activeOnlyFilter = false;
    this.tagFilter = [];
    this.groupFilter = null;
  }

  restoreFilters(snapshot: FilterSnapshot): void {
    this.activeFilter = snapshot.role;
    this.activeOnlyFilter = snapshot.activeOnly;
    this.tagFilter = [...snapshot.tags];
    this.groupFilter = snapshot.group;
  }

  /** Whether the legend has anything narrowed right now, across all four filters. */
  readonly hasActiveFilter = $derived(
    this.activeFilter !== null ||
      this.activeOnlyFilter ||
      this.tagFilter.length > 0 ||
      this.groupFilter !== null,
  );

  /**
   * The ids of the parts the current filters are showing — what a PDF
   * export's "only the parts shown" scope walks. Lives here rather than
   * beside that export: it is a pure function of fields this store already
   * owns, and `Diagram.svelte`'s dimming asks the identical question of the
   * identical fields (via `survivesFilters` directly, since the diagram is
   * prop-driven and never reaches into the store) — a second hand-rolled
   * copy of "which parts survive" is exactly the drift `survivesFilters` was
   * pulled out to prevent.
   */
  readonly visiblePartIds = $derived(
    this.parts
      .filter((part) =>
        survivesFilters(
          part.role,
          part.active,
          part.feelings,
          groupsForPart(part.id, this.groups).map((group) => group.id),
          {
            activeFilter: this.activeFilter,
            activeOnlyFilter: this.activeOnlyFilter,
            tagFilter: this.tagFilter,
            groupFilter: this.groupFilter,
          },
        ),
      )
      .map((part) => part.id),
  );

  /** The part whose detail panel is open, or null when nothing is selected. */
  selectedPartId = $state<string | null>(null);

  /**
   * What the add/edit modal is doing, or null when it is closed.
   *
   * The plan describes this as an `editingPartId` where null means "adding
   * new", but that needs a second flag to say whether the modal is open at
   * all, and two fields that must agree is a bug waiting to happen. One
   * nullable union can't represent a contradictory state.
   */
  editing = $state<{ kind: "new" } | { kind: "existing"; id: string } | null>(
    null,
  );

  readonly editingPart = $derived.by(() => {
    const target = this.editing;
    if (target?.kind !== "existing") return null;
    return this.parts.find((part) => part.id === target.id) ?? null;
  });

  readonly selectedPart = $derived(
    this.parts.find((part) => part.id === this.selectedPartId) ?? null,
  );

  select(id: string): void {
    this.selectedPartId = id;
    this.selectedConnectionId = null;
  }

  clearSelection(): void {
    this.selectedPartId = null;
    this.selectedConnectionId = null;
  }

  /**
   * Remove a part and every connection naming it, at either end. Leaving a
   * connection behind would put an id in the store — and later in
   * localStorage — that resolves to nothing.
   */
  deletePart(id: string): void {
    this.showingExample = false;
    this.parts = this.parts.filter((part) => part.id !== id);
    this.connections = this.connections.filter(
      (connection) =>
        connection.sourceId !== id && connection.targetId !== id,
    );
    // Same reasoning as the connections above: a member id that resolves to
    // nothing would outlive the part in localStorage. The group itself stays,
    // even if this empties it — a team someone named is still theirs to fill.
    this.groups = this.groups.map((group) =>
      group.memberIds.includes(id)
        ? { ...group, memberIds: group.memberIds.filter((member) => member !== id) }
        : group,
    );
    if (this.selectedPartId === id) this.selectedPartId = null;
  }

  /**
   * Empty the map and keep it emptied.
   *
   * `showingExample` goes false even though nothing is on screen, which is the
   * whole point: the flag means "this is the untouched sample", not "this is
   * empty". Left true, the `$effect` in App would decline to persist, and the
   * next load would find no blob and seed the six demo parts straight back —
   * which is exactly the thing someone clicking this is trying to get rid of.
   */
  startFresh(ownerName: string): void {
    this.showingExample = false;
    this.ownerName = ownerName.trim();
    this.parts = [];
    this.connections = [];
    this.groups = [];
    this.selectedPartId = null;
    this.selectedConnectionId = null;
    this.editing = null;
    // A filter left over from the previous map would hide most of the new
    // one, and nothing on screen would connect the emptiness to the pill.
    this.activeFilter = null;
    this.activeOnlyFilter = false;
    this.tagFilter = [];
    this.showRoleColors = false;
    this.groupFilter = null;
  }

  /**
   * Swap in a whole map, as restoring a backup does. The caller is expected to
   * have validated it — `parseMap` is the one way in — since everything
   * downstream of here trusts the store.
   */
  replaceAll(
    parts: Part[],
    connections: Connection[],
    ownerName: string,
    groups: PartGroup[],
  ): void {
    this.showingExample = false;
    this.ownerName = ownerName;
    this.parts = parts;
    this.connections = connections;
    this.groups = groups;
    this.selectedPartId = null;
    this.selectedConnectionId = null;
    this.editing = null;
    // A filter left over from the previous map would hide most of the new
    // one, and nothing on screen would connect the emptiness to the pill.
    this.activeFilter = null;
    this.activeOnlyFilter = false;
    this.tagFilter = [];
    this.showRoleColors = false;
    this.groupFilter = null;
  }

  startAdding(): void {
    this.editing = { kind: "new" };
  }

  startEditing(id: string): void {
    this.editing = { kind: "existing", id };
  }

  stopEditing(): void {
    this.editing = null;
  }

  /** Add a part and select it, so the map shows what was just created. */
  addPart(draft: PartDraft): void {
    this.showingExample = false;
    // Someone who has just picked a colour should see it, not role colours.
    if (draft.color !== null) this.showRoleColors = false;
    const part: Part = { id: crypto.randomUUID(), ...draft };
    this.parts = [...this.parts, part];
    this.selectedPartId = part.id;
    this.editing = null;
  }

  updatePart(id: string, draft: PartDraft): void {
    this.showingExample = false;
    const before = this.parts.find((part) => part.id === id);
    // Someone who has just picked a colour should see it, not role colours.
    if (draft.color !== null && draft.color !== before?.color) {
      this.showRoleColors = false;
    }
    this.parts = this.parts.map((part) =>
      part.id === id ? { ...draft, id } : part,
    );
    this.editing = null;
  }

  /**
   * The connection whose label is being edited, or null.
   *
   * Selecting a connection and editing its label are the same state here,
   * because the plan makes them the same gesture: clicking a connector opens
   * its label editor, and a newly drawn one opens it immediately. A second
   * field for "selected but not editing" would have no way to be reached.
   *
   * The in-progress drag itself is deliberately *not* here — it lives in
   * `Diagram.svelte`. It is transient interaction state that never persists,
   * never outlives the gesture, and is read by nothing outside that subtree.
   */
  selectedConnectionId = $state<string | null>(null);

  /** True when a connection already runs from `sourceId` to `targetId`. */
  hasConnection(sourceId: EndpointId, targetId: EndpointId): boolean {
    const key = connectionEdgeKey(sourceId, targetId);
    return this.connections.some(
      (connection) =>
        connectionEdgeKey(connection.sourceId, connection.targetId) === key,
    );
  }

  /**
   * Create a connection and open its label editor, per the plan's flow.
   *
   * Refuses a second connection in the same direction. The reverse edge is
   * deliberately allowed: A->B and B->A are different relations (see
   * `connectionEdgeKey`). The diagram also declines to offer an
   * already-connected node as a drop target for that direction, so this guard
   * should be unreachable from the canvas — it is here for the paths that
   * don't go through a drag.
   */
  addConnection(sourceId: EndpointId, targetId: EndpointId): void {
    if (sourceId === targetId) return;
    if (this.hasConnection(sourceId, targetId)) return;
    this.showingExample = false;
    const connection: Connection = {
      id: crypto.randomUUID(),
      sourceId,
      targetId,
      label: "",
    };
    this.connections = [...this.connections, connection];
    this.selectedConnectionId = connection.id;
  }

  selectConnection(id: string): void {
    this.selectedConnectionId = id;
    // A connector and a part are never both selected: two open editors would
    // compete for Escape and for the Delete key.
    this.selectedPartId = null;
  }

  clearConnectionSelection(): void {
    this.selectedConnectionId = null;
  }

  /** Blurring with an empty label is allowed — it stays editable later. */
  setConnectionLabel(id: string, label: string): void {
    this.showingExample = false;
    this.connections = this.connections.map((connection) =>
      connection.id === id ? { ...connection, label: label.trim() } : connection,
    );
  }

  deleteConnection(id: string): void {
    this.showingExample = false;
    this.connections = this.connections.filter(
      (connection) => connection.id !== id,
    );
    if (this.selectedConnectionId === id) this.selectedConnectionId = null;
  }

  /**
   * Write a dragged position as a manual override. `computeLayout` consults it
   * verbatim from here on and stops placing this part in its sector — the part
   * still consumes its slot there, so its untouched siblings don't reshuffle
   * underneath it.
   */
  movePart(id: string, { x, y }: Point): void {
    this.showingExample = false;
    this.parts = this.parts.map((part) =>
      part.id === id ? { ...part, x, y } : part,
    );
  }

  /**
   * Flip a part's active flag directly from the canvas, bypassing the edit
   * modal — the whole point of having `active` as its own field rather than
   * a value buried in free-text `status`.
   */
  toggleActive(id: string): void {
    this.showingExample = false;
    this.parts = this.parts.map((part) =>
      part.id === id ? { ...part, active: !part.active } : part,
    );
  }

  /**
   * Save the "get to know this part" answers from the wizard, which edits
   * them on their own rather than through the edit modal.
   */
  setClinicianNotes(id: string, notes: ClinicianNotes): void {
    this.showingExample = false;
    this.parts = this.parts.map((part) =>
      part.id === id ? { ...part, clinicianNotes: trimClinicianNotes(notes) } : part,
    );
  }

  /**
   * Quick-rate how blended a part is from the detail panel, bypassing the
   * edit modal. null clears the rating. A value off the scale is ignored
   * rather than stored, so nothing the persistence check would reject can
   * reach localStorage through here.
   */
  setBlended(id: string, blended: number | null): void {
    if (blended !== null && !isBlendedRating(blended)) return;
    this.showingExample = false;
    this.parts = this.parts.map((part) =>
      part.id === id ? { ...part, blended } : part,
    );
  }

  /**
   * Quick-edit a part's feelings directly from the detail panel, bypassing
   * the edit modal — same idea as `toggleActive` above.
   */
  setFeelings(id: string, feelings: string[]): void {
    this.showingExample = false;
    this.parts = this.parts.map((part) =>
      part.id === id ? { ...part, feelings } : part,
    );
  }

  /**
   * Create a group and return its id. A name that trims to nothing is
   * refused rather than stored: an unnamed group would show in the legend as
   * a blank row nobody could tell apart from the next one. Member ids that
   * aren't parts are dropped for the same reason `deletePart` cascades.
   */
  addGroup(name: string, color: GroupColor, memberIds: readonly string[]): string | null {
    const trimmed = name.trim();
    if (trimmed === "") return null;
    this.showingExample = false;
    const group: PartGroup = {
      id: crypto.randomUUID(),
      name: trimmed,
      color,
      memberIds: this.resolvableMembers(memberIds),
    };
    this.groups = [...this.groups, group];
    return group.id;
  }

  /** Rename, recolour or re-member a group. An empty name keeps the old one. */
  updateGroup(
    id: string,
    changes: { name: string; color: GroupColor; memberIds: readonly string[] },
  ): void {
    this.showingExample = false;
    const trimmed = changes.name.trim();
    this.groups = this.groups.map((group) =>
      group.id === id
        ? {
            ...group,
            name: trimmed === "" ? group.name : trimmed,
            color: changes.color,
            memberIds: this.resolvableMembers(changes.memberIds),
          }
        : group,
    );
  }

  /** Delete a group. Its members are untouched — only the grouping goes. */
  deleteGroup(id: string): void {
    this.showingExample = false;
    this.groups = this.groups.filter((group) => group.id !== id);
    // A filter naming a group that no longer exists would fade every part on
    // the map with nothing left in the legend to explain why.
    if (this.groupFilter === id) this.groupFilter = null;
  }

  /** Keep only ids naming a real part, each once, in the order given. */
  private resolvableMembers(memberIds: readonly string[]): string[] {
    const ids = new Set(this.parts.map((part) => part.id));
    return [...new Set(memberIds)].filter((id) => ids.has(id));
  }

  /** Every connection touching a part, in either direction. */
  connectionsFor(id: string): Connection[] {
    return this.connections.filter(
      (connection) =>
        connection.sourceId === id || connection.targetId === id,
    );
  }
}

export const store = new MapStore();
