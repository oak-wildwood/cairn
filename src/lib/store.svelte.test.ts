// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { computeLayout } from "./layout";
import { store } from "./store.svelte";
import { SELF_ID } from "./types";
import { emptyClinicianNotes } from "./clinicianNotes";
import { makeGroup, makePart } from "./testParts";

/**
 * `store` is a module-level singleton (see store.svelte.ts), so every test
 * resets it through `startFresh` rather than re-importing the module.
 */
beforeEach(() => {
  store.startFresh("");
});

describe("deletePart", () => {
  it("removes the part and every connection naming it, at either end", () => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b" }), makePart({ id: "c" })];
    store.connections = [
      { id: "c1", sourceId: "a", targetId: "b", label: "protects" },
      { id: "c2", sourceId: "c", targetId: "a", label: "triggers" },
      { id: "c3", sourceId: "b", targetId: "c", label: "polarized with" },
    ];

    store.deletePart("a");

    expect(store.parts.map((part) => part.id)).toEqual(["b", "c"]);
    expect(store.connections.map((connection) => connection.id)).toEqual(["c3"]);
  });

  it("removes the part from every group, and keeps the groups", () => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b" })];
    store.groups = [
      makeGroup({ id: "g1", memberIds: ["a", "b"] }),
      makeGroup({ id: "g2", memberIds: ["a"] }),
      makeGroup({ id: "g3", memberIds: ["b"] }),
    ];

    store.deletePart("a");

    expect(store.groups.map((group) => [group.id, group.memberIds])).toEqual([
      ["g1", ["b"]],
      ["g2", []],
      ["g3", ["b"]],
    ]);
  });

  it("clears the selection when the deleted part was selected", () => {
    store.parts = [makePart({ id: "a" })];
    store.select("a");
    store.deletePart("a");
    expect(store.selectedPartId).toBeNull();
  });

  it("leaves a different part's selection alone", () => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b" })];
    store.select("b");
    store.deletePart("a");
    expect(store.selectedPartId).toBe("b");
  });

  it("marks the map as the user's own", () => {
    store.parts = [makePart({ id: "a" })];
    store.showingExample = true;
    store.deletePart("a");
    expect(store.showingExample).toBe(false);
  });
});

describe("addPart", () => {
  it("appends the part with a fresh id, selects it and closes the modal", () => {
    const existing = makePart({ id: "a" });
    store.parts = [existing];
    store.startAdding();
    store.showingExample = true;

    const { id: _ignored, ...draft } = makePart({ name: "The Avoider", role: "exile" });
    store.addPart(draft);

    expect(store.parts).toHaveLength(2);
    expect(store.parts[0]).toEqual(existing);
    const added = store.parts[1];
    expect(added).toEqual({ ...draft, id: added.id });
    expect(added.id).not.toBe("");
    expect(added.id).not.toBe("a");
    expect(store.selectedPartId).toBe(added.id);
    expect(store.selectedPart).toEqual(added);
    expect(store.editing).toBeNull();
    // Left true, App would decline to save and the next load would reseed
    // the demo over the user's first part.
    expect(store.showingExample).toBe(false);
  });

  it("gives each added part its own id", () => {
    const { id: _ignored, ...draft } = makePart();
    store.addPart(draft);
    store.addPart(draft);
    expect(store.parts[0].id).not.toBe(store.parts[1].id);
  });
});

describe("editing state", () => {
  it("opens the modal for a new part with no part to edit", () => {
    store.parts = [makePart({ id: "a" })];
    store.startAdding();
    expect(store.editing).toEqual({ kind: "new" });
    expect(store.editingPart).toBeNull();
  });

  it("opens the modal on an existing part and resolves it", () => {
    const target = makePart({ id: "b", name: "The Analyst" });
    store.parts = [makePart({ id: "a" }), target];
    store.startEditing("b");
    expect(store.editing).toEqual({ kind: "existing", id: "b" });
    expect(store.editingPart).toEqual(target);
  });

  it("resolves to null when the part being edited no longer exists", () => {
    store.parts = [makePart({ id: "a" })];
    store.startEditing("gone");
    expect(store.editingPart).toBeNull();
  });

  it("is null when the modal is closed", () => {
    store.parts = [makePart({ id: "a" })];
    store.startEditing("a");
    store.stopEditing();
    expect(store.editing).toBeNull();
    expect(store.editingPart).toBeNull();
  });
});

describe("selectedPart", () => {
  it("resolves the selected id to its part", () => {
    const target = makePart({ id: "b" });
    store.parts = [makePart({ id: "a" }), target];
    store.select("b");
    expect(store.selectedPart).toEqual(target);
  });

  it("is null with nothing selected, or a selection that no longer resolves", () => {
    store.parts = [makePart({ id: "a" })];
    expect(store.selectedPart).toBeNull();
    store.selectedPartId = "gone";
    expect(store.selectedPart).toBeNull();
  });
});

describe("addConnection / hasConnection", () => {
  it("allows a reverse edge but refuses to repeat the same direction", () => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b" })];

    store.addConnection("a", "b");
    expect(store.hasConnection("a", "b")).toBe(true);
    expect(store.hasConnection("b", "a")).toBe(false);

    // Same direction again: refused.
    store.addConnection("a", "b");
    expect(store.connections).toHaveLength(1);

    // Reverse direction: a distinct relation, so it's allowed.
    store.addConnection("b", "a");
    expect(store.connections).toHaveLength(2);
    expect(store.hasConnection("b", "a")).toBe(true);
  });

  it("refuses a connection from a part to itself", () => {
    store.parts = [makePart({ id: "a" })];
    store.addConnection("a", "a");
    expect(store.connections).toHaveLength(0);
  });

  it("selects the new connection with an empty label, and marks the map as the user's", () => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b" })];
    store.showingExample = true;

    store.addConnection("a", "b");

    const [connection] = store.connections;
    expect(connection).toEqual({ id: connection.id, sourceId: "a", targetId: "b", label: "" });
    expect(store.selectedConnectionId).toBe(connection.id);
    expect(store.showingExample).toBe(false);
  });

  it("allows Self as either endpoint", () => {
    store.parts = [makePart({ id: "a" })];
    store.addConnection("a", SELF_ID);
    expect(store.hasConnection("a", SELF_ID)).toBe(true);
  });
});

describe("visiblePartIds", () => {
  it("combines the role, active-only and tag filters", () => {
    store.parts = [
      makePart({ id: "a", role: "manager", active: true, feelings: ["shame"] }),
      makePart({ id: "b", role: "manager", active: false, feelings: ["shame"] }),
      makePart({ id: "c", role: "exile", active: true, feelings: ["shame"] }),
    ];

    store.setFilter("manager");
    store.toggleActiveOnlyFilter();
    store.setTagFilter(["shame"]);

    expect(store.visiblePartIds).toEqual(["a"]);
  });

  it("narrows to the tag filter on its own", () => {
    store.parts = [
      makePart({ id: "a", feelings: ["shame"] }),
      makePart({ id: "b", feelings: ["tired"] }),
    ];
    store.setTagFilter(["shame"]);
    expect(store.tagFilter).toEqual(["shame"]);
    expect(store.visiblePartIds).toEqual(["a"]);
  });

  it("narrows to the group filter on its own", () => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b" }), makePart({ id: "c" })];
    store.groups = [
      makeGroup({ id: "g1", memberIds: ["c", "a"] }),
      makeGroup({ id: "g2", memberIds: ["b"] }),
    ];
    store.setGroupFilter("g1");
    expect(store.groupFilter).toBe("g1");
    expect(store.visiblePartIds).toEqual(["a", "c"]);
  });
});

describe("hasActiveFilter", () => {
  it("is false with no filter set", () => {
    expect(store.hasActiveFilter).toBe(false);
  });

  it("is true for a role filter alone", () => {
    store.setFilter("manager");
    expect(store.hasActiveFilter).toBe(true);
  });

  it("is true for the active-only filter alone", () => {
    store.toggleActiveOnlyFilter();
    expect(store.hasActiveFilter).toBe(true);
  });

  it("is true for a tag filter alone", () => {
    store.setTagFilter(["shame"]);
    expect(store.hasActiveFilter).toBe(true);
  });

  it("is true for a group filter alone", () => {
    store.setGroupFilter("g1");
    expect(store.hasActiveFilter).toBe(true);
  });
});

describe("filterSnapshot / clearFilters / restoreFilters", () => {
  function narrowEverything(): void {
    store.setFilter("manager");
    store.toggleActiveOnlyFilter();
    store.setTagFilter(["shame"]);
    store.setGroupFilter("g1");
  }

  it("clears all four filters, the group filter included", () => {
    narrowEverything();
    store.clearFilters();
    expect(store.activeFilter).toBeNull();
    expect(store.activeOnlyFilter).toBe(false);
    expect(store.tagFilter).toEqual([]);
    expect(store.groupFilter).toBeNull();
    expect(store.hasActiveFilter).toBe(false);
  });

  it("puts back exactly the filters it captured", () => {
    narrowEverything();
    const snapshot = store.filterSnapshot();
    store.clearFilters();
    store.restoreFilters(snapshot);
    expect(store.activeFilter).toBe("manager");
    expect(store.activeOnlyFilter).toBe(true);
    expect(store.tagFilter).toEqual(["shame"]);
    expect(store.groupFilter).toBe("g1");
  });

  it("restores an unfiltered state as unfiltered", () => {
    const snapshot = store.filterSnapshot();
    narrowEverything();
    store.restoreFilters(snapshot);
    expect(store.hasActiveFilter).toBe(false);
  });

  it("keeps the captured tags apart from later changes", () => {
    store.setTagFilter(["shame"]);
    const snapshot = store.filterSnapshot();
    store.tagFilter.push("anger");
    store.restoreFilters(snapshot);
    expect(store.tagFilter).toEqual(["shame"]);
  });
});

describe("groups", () => {
  beforeEach(() => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b" })];
    store.showingExample = true;
  });

  it("adds a group with a trimmed name, and returns its id", () => {
    const id = store.addGroup("  Guards  ", "sage", ["a"]);
    expect(store.groups).toEqual([
      { id, name: "Guards", color: "sage", memberIds: ["a"] },
    ]);
    expect(store.showingExample).toBe(false);
  });

  it("refuses a group with no name", () => {
    expect(store.addGroup("   ", "teal", ["a"])).toBeNull();
    expect(store.groups).toEqual([]);
    expect(store.showingExample).toBe(true);
  });

  it("keeps only members that are parts, each once", () => {
    store.addGroup("Guards", "teal", ["b", "missing", "a", "b", SELF_ID]);
    expect(store.groups[0].memberIds).toEqual(["b", "a"]);
  });

  it("updates only the named group", () => {
    store.groups = [
      makeGroup({ id: "g1", name: "One", memberIds: ["a"] }),
      makeGroup({ id: "g2", name: "Two", memberIds: ["a"] }),
    ];
    store.updateGroup("g1", { name: " Renamed ", color: "mint", memberIds: ["b", "gone"] });
    expect(store.groups).toEqual([
      { id: "g1", name: "Renamed", color: "mint", memberIds: ["b"] },
      makeGroup({ id: "g2", name: "Two", memberIds: ["a"] }),
    ]);
    expect(store.showingExample).toBe(false);
  });

  it("keeps the old name when an update's name is blank", () => {
    store.groups = [makeGroup({ id: "g1", name: "One" })];
    store.updateGroup("g1", { name: " ", color: "teal", memberIds: [] });
    expect(store.groups[0].name).toBe("One");
  });

  it("deletes a group without touching its members", () => {
    store.groups = [makeGroup({ id: "g1", memberIds: ["a"] }), makeGroup({ id: "g2" })];
    store.deleteGroup("g1");
    expect(store.groups.map((group) => group.id)).toEqual(["g2"]);
    expect(store.parts.map((part) => part.id)).toEqual(["a", "b"]);
    expect(store.showingExample).toBe(false);
  });

  it("clears the group filter when its group is deleted", () => {
    store.groups = [makeGroup({ id: "g1" }), makeGroup({ id: "g2" })];
    store.setGroupFilter("g1");
    store.deleteGroup("g1");
    expect(store.groupFilter).toBeNull();
  });

  it("leaves a different group's filter alone", () => {
    store.groups = [makeGroup({ id: "g1" }), makeGroup({ id: "g2" })];
    store.setGroupFilter("g2");
    store.deleteGroup("g1");
    expect(store.groupFilter).toBe("g2");
  });
});

describe("toggleActive", () => {
  it("flips only the targeted part", () => {
    store.parts = [
      makePart({ id: "a", active: false }),
      makePart({ id: "b", active: false }),
    ];
    store.showingExample = true;
    store.toggleActive("a");
    expect(store.parts.find((part) => part.id === "a")?.active).toBe(true);
    expect(store.parts.find((part) => part.id === "b")?.active).toBe(false);
    expect(store.showingExample).toBe(false);
  });
});

describe("setClinicianNotes", () => {
  it("saves trimmed answers to only the targeted part", () => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b" })];
    store.showingExample = true;
    store.setClinicianNotes("a", { ...emptyClinicianNotes(), needs: "  rest  " });
    expect(store.parts[0].clinicianNotes).toEqual({ ...emptyClinicianNotes(), needs: "rest" });
    expect(store.parts[1].clinicianNotes).toEqual(emptyClinicianNotes());
    expect(store.showingExample).toBe(false);
  });
});

describe("setBlended", () => {
  beforeEach(() => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b", blended: 3 })];
    store.showingExample = true;
  });

  it("rates only the targeted part", () => {
    store.setBlended("a", 7);
    expect(store.parts.map((part) => part.blended)).toEqual([7, 3]);
    expect(store.showingExample).toBe(false);
  });

  it("clears a rating with null", () => {
    store.setBlended("b", null);
    expect(store.parts.map((part) => part.blended)).toEqual([null, null]);
  });

  it.each([0, 11, 2.5])("ignores %s, which is off the scale", (value) => {
    store.setBlended("b", value);
    expect(store.parts.map((part) => part.blended)).toEqual([null, 3]);
    expect(store.showingExample).toBe(true);
  });
});

describe("startFresh", () => {
  it("empties the map and clears every filter and selection", () => {
    store.parts = [makePart({ id: "a" })];
    store.connections = [{ id: "c1", sourceId: "a", targetId: SELF_ID, label: "" }];
    store.select("a");
    store.setFilter("manager");
    store.toggleActiveOnlyFilter();
    store.setTagFilter(["shame"]);
    store.groups = [makeGroup({ id: "g1", memberIds: ["a"] })];
    store.setGroupFilter("g1");

    store.startFresh("Someone");

    expect(store.parts).toEqual([]);
    expect(store.connections).toEqual([]);
    expect(store.groups).toEqual([]);
    expect(store.groupFilter).toBeNull();
    expect(store.selectedPartId).toBeNull();
    expect(store.activeFilter).toBeNull();
    expect(store.activeOnlyFilter).toBe(false);
    expect(store.tagFilter).toEqual([]);
    expect(store.ownerName).toBe("Someone");
    expect(store.showingExample).toBe(false);
  });

  it("trims the owner's name", () => {
    store.startFresh("  Someone  ");
    expect(store.ownerName).toBe("Someone");
  });
});

describe("updatePart", () => {
  it("replaces the part's fields but keeps its id, leaving the others alone", () => {
    const other = makePart({ id: "b", name: "The Analyst" });
    store.parts = [makePart({ id: "a", name: "The Fixer" }), other];
    store.startEditing("a");
    store.showingExample = true;

    // A draft carrying a stray id must not be able to change the part's own.
    const { id: _ignored, ...draft } = makePart({ name: "The Avoider", role: "exile" });
    store.updatePart("a", { ...draft, id: "smuggled" } as typeof draft);

    expect(store.parts).toEqual([
      makePart({ id: "a", name: "The Avoider", role: "exile" }),
      other,
    ]);
    expect(store.editing).toBeNull();
    expect(store.showingExample).toBe(false);
  });
});

describe("movePart", () => {
  it("writes an override on the moved part only, leaving the others null rather than 0", () => {
    store.parts = [makePart({ id: "a" }), makePart({ id: "b" })];
    store.showingExample = true;

    store.movePart("a", { x: 12, y: -34 });

    expect(store.parts[0]).toMatchObject({ id: "a", x: 12, y: -34 });
    expect(store.parts[1].x).toBeNull();
    expect(store.parts[1].y).toBeNull();
    expect(store.showingExample).toBe(false);
  });

  it("keeps the moved part's slot, so its siblings don't reshuffle", () => {
    store.parts = [
      makePart({ id: "a", role: "manager" }),
      makePart({ id: "b", role: "manager" }),
      makePart({ id: "c", role: "manager" }),
    ];
    const before = computeLayout(store.parts);

    store.movePart("a", { x: 400, y: 400 });
    const after = computeLayout(store.parts);

    expect(after.get("a")).toEqual({ x: 400, y: 400 });
    expect(after.get("b")).toEqual(before.get("b"));
    expect(after.get("c")).toEqual(before.get("c"));
  });
});

describe("setFeelings", () => {
  it("replaces the feelings of the targeted part only", () => {
    store.parts = [
      makePart({ id: "a", feelings: ["tired"] }),
      makePart({ id: "b", feelings: ["tired"] }),
    ];
    store.showingExample = true;

    store.setFeelings("a", ["anxious", "proud"]);

    expect(store.parts[0].feelings).toEqual(["anxious", "proud"]);
    expect(store.parts[1].feelings).toEqual(["tired"]);
    expect(store.showingExample).toBe(false);
  });
});

describe("replaceAll", () => {
  it("swaps in the whole map and drops every selection, edit and filter", () => {
    store.parts = [makePart({ id: "old" })];
    store.select("old");
    store.startEditing("old");
    store.setFilter("exile");
    store.toggleActiveOnlyFilter();
    store.setTagFilter(["shame"]);
    store.setGroupFilter("old-group");
    store.showingExample = true;

    const parts = [makePart({ id: "a" }), makePart({ id: "b" })];
    const connections = [{ id: "c1", sourceId: "a", targetId: "b", label: "protects" }];
    const groups = [makeGroup({ id: "g1", memberIds: ["a"] })];
    store.replaceAll(parts, connections, "Demo User", groups);

    expect(store.parts).toEqual(parts);
    expect(store.groups).toEqual(groups);
    expect(store.groupFilter).toBeNull();
    expect(store.connections).toEqual(connections);
    expect(store.ownerName).toBe("Demo User");
    expect(store.selectedPartId).toBeNull();
    expect(store.selectedConnectionId).toBeNull();
    expect(store.editing).toBeNull();
    expect(store.activeFilter).toBeNull();
    expect(store.activeOnlyFilter).toBe(false);
    expect(store.tagFilter).toEqual([]);
    expect(store.showingExample).toBe(false);
  });
});

describe("deleteConnection", () => {
  it("removes only that connection, and clears its selection", () => {
    store.connections = [
      { id: "c1", sourceId: "a", targetId: "b", label: "protects" },
      { id: "c2", sourceId: "b", targetId: "a", label: "triggers" },
    ];
    store.selectConnection("c1");
    store.showingExample = true;

    store.deleteConnection("c1");

    expect(store.connections.map((connection) => connection.id)).toEqual(["c2"]);
    expect(store.selectedConnectionId).toBeNull();
    expect(store.showingExample).toBe(false);
  });

  it("leaves a different connection's selection alone", () => {
    store.connections = [
      { id: "c1", sourceId: "a", targetId: "b", label: "" },
      { id: "c2", sourceId: "b", targetId: "a", label: "" },
    ];
    store.selectConnection("c2");

    store.deleteConnection("c1");

    expect(store.selectedConnectionId).toBe("c2");
  });
});

describe("setConnectionLabel", () => {
  it("trims and writes the label on the targeted connection only", () => {
    store.connections = [
      { id: "c1", sourceId: "a", targetId: "b", label: "" },
      { id: "c2", sourceId: "b", targetId: "a", label: "triggers" },
    ];
    store.showingExample = true;

    store.setConnectionLabel("c1", "  protects  ");

    expect(store.connections).toEqual([
      { id: "c1", sourceId: "a", targetId: "b", label: "protects" },
      { id: "c2", sourceId: "b", targetId: "a", label: "triggers" },
    ]);
    expect(store.showingExample).toBe(false);
  });
});

describe("clearConnectionSelection", () => {
  it("clears only the connection selection", () => {
    store.connections = [{ id: "c1", sourceId: "a", targetId: "b", label: "" }];
    store.selectConnection("c1");
    store.clearConnectionSelection();
    expect(store.selectedConnectionId).toBeNull();
    expect(store.connections).toHaveLength(1);
  });
});

describe("connectionsFor", () => {
  it("returns every connection touching the part, in either direction", () => {
    store.connections = [
      { id: "c1", sourceId: "a", targetId: "b", label: "" },
      { id: "c2", sourceId: "c", targetId: "a", label: "" },
      { id: "c3", sourceId: "b", targetId: "c", label: "" },
    ];
    expect(store.connectionsFor("a").map((connection) => connection.id)).toEqual(["c1", "c2"]);
    expect(store.connectionsFor("missing")).toEqual([]);
  });
});

describe("role colours switch", () => {
  function draft(color: string | null) {
    const { id: _id, ...rest } = makePart({ color });
    return rest;
  }

  it("starts off, and turns on and off", () => {
    expect(store.showRoleColors).toBe(false);
    store.setShowRoleColors(true);
    expect(store.showRoleColors).toBe(true);
    store.setShowRoleColors(false);
    expect(store.showRoleColors).toBe(false);
  });

  it("turns off when a part is added with a colour, so the colour shows", () => {
    store.setShowRoleColors(true);
    store.addPart(draft(null));
    expect(store.showRoleColors).toBe(true);
    store.addPart(draft("#5cc8b0"));
    expect(store.showRoleColors).toBe(false);
  });

  it("turns off when an edit gives a part a new colour, and only then", () => {
    store.parts = [makePart({ id: "a", color: "#5cc8b0" })];
    store.setShowRoleColors(true);
    store.updatePart("a", draft("#5cc8b0"));
    expect(store.showRoleColors).toBe(true);
    store.updatePart("a", draft(null));
    expect(store.showRoleColors).toBe(true);
    store.updatePart("a", draft("#f08a7e"));
    expect(store.showRoleColors).toBe(false);
    expect(store.parts[0].color).toBe("#f08a7e");
  });

  it("compares against the part being edited, not another one", () => {
    store.parts = [makePart({ id: "a", color: "#f08a7e" }), makePart({ id: "b", color: "#5cc8b0" })];
    store.setShowRoleColors(true);
    // "b" keeps its own colour; "a" having this colour is irrelevant.
    store.updatePart("b", draft("#5cc8b0"));
    expect(store.showRoleColors).toBe(true);
  });

  it("ignores an edit to a part that isn't there", () => {
    store.parts = [makePart({ id: "a" })];
    expect(() => store.updatePart("missing", draft("#5cc8b0"))).not.toThrow();
    expect(store.parts.map((part) => part.id)).toEqual(["a"]);
  });

  it("resets when the map is cleared or replaced", () => {
    store.setShowRoleColors(true);
    store.startFresh("");
    expect(store.showRoleColors).toBe(false);
    store.setShowRoleColors(true);
    store.replaceAll([], [], "", []);
    expect(store.showRoleColors).toBe(false);
  });
});
