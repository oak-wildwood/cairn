// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isDemoRoute,
  loadState,
  parseMap,
  saveState,
  saveStateDebounced,
} from "./persistence";
import { SCHEMA_VERSION, SELF_ID } from "./types";
import { emptyClinicianNotes } from "./clinicianNotes";
import { GROUP_COLORS } from "./theme";
import type { Connection, GroupColor, PersistedState } from "./types";
import { makeGroup, makePart } from "./testParts";

function validState(overrides: Partial<PersistedState> = {}): PersistedState {
  return {
    schemaVersion: SCHEMA_VERSION,
    parts: [makePart({ id: "a" }), makePart({ id: "b" })],
    connections: [],
    ...overrides,
  };
}

/** A valid map with no parts, for tests that supply their own or need none. */
function emptyState(overrides: Partial<PersistedState> = {}): PersistedState {
  return validState({ parts: [], ...overrides });
}

/** A schema-1 part: every `Part` field except `active`. */
function makeLegacyPart(overrides: Record<string, unknown> = {}) {
  const { active: _active, ...rest } = makePart();
  return { ...rest, ...overrides };
}

// The URL is reset before every test, not at the end of the ones that change
// it, so a failing demo-route test can't strand the rest of the file on
// /demo/, where loadState and saveState silently do nothing.
beforeEach(() => {
  localStorage.clear();
  history.pushState({}, "", "/");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("parseMap", () => {
  it("returns null for text that isn't JSON", () => {
    expect(parseMap("not json")).toBeNull();
  });

  it("returns null for JSON that doesn't match the schema", () => {
    expect(parseMap(JSON.stringify({ hello: "world" }))).toBeNull();
  });

  it("accepts a well-formed current-schema blob", () => {
    const state = validState();
    expect(parseMap(JSON.stringify(state))).toEqual(state);
  });

  it("lowercases feelings so the same tag can't be split by case", () => {
    const state = validState({
      parts: [makePart({ id: "a", feelings: ["Anxious", "anxious", "Sad"] })],
    });
    const result = parseMap(JSON.stringify(state));
    expect(result?.parts[0].feelings).toEqual(["anxious", "sad"]);
  });

  it("drops a connection naming a part that no longer exists", () => {
    const state = validState({
      parts: [makePart({ id: "a" })],
      connections: [
        { id: "c1", sourceId: "a", targetId: "ghost", label: "protects" },
        { id: "c2", sourceId: "a", targetId: SELF_ID, label: "connected to" },
      ],
    });
    const result = parseMap(JSON.stringify(state));
    expect(result?.connections.map((c) => c.id)).toEqual(["c2"]);
  });

  it("drops a self-loop connection", () => {
    const state = validState({
      parts: [makePart({ id: "a" })],
      connections: [{ id: "c1", sourceId: "a", targetId: "a", label: "" }],
    });
    expect(parseMap(JSON.stringify(state))?.connections).toEqual([]);
  });

  it("dedupes an exact repeat of the same direction, but keeps the reverse edge", () => {
    const state = validState({
      parts: [makePart({ id: "a" }), makePart({ id: "b" })],
      connections: [
        { id: "c1", sourceId: "a", targetId: "b", label: "protects" },
        { id: "c2", sourceId: "a", targetId: "b", label: "protects again" },
        { id: "c3", sourceId: "b", targetId: "a", label: "triggers" },
      ],
    });
    const result = parseMap(JSON.stringify(state));
    expect(result?.connections.map((c) => c.id)).toEqual(["c1", "c3"]);
  });

  it("reads a part saved before personal colours as having none", () => {
    const { color: _color, ...older } = makePart({ id: "a" });
    const parsed = parseMap(JSON.stringify({ ...emptyState(), parts: [older] }));
    expect(parsed?.parts[0].color).toBeNull();
    expect(parsed?.parts[0].id).toBe("a");
  });

  it("keeps a part's colour, lowercased", () => {
    const parsed = parseMap(
      JSON.stringify(emptyState({ parts: [makePart({ id: "a", color: "#5CC8B0" })] })),
    );
    expect(parsed?.parts[0].color).toBe("#5cc8b0");
  });

  it("rejects a part whose colour isn't a colour", () => {
    for (const color of ["teal", "#5cc8b", 5]) {
      const blob = { ...emptyState(), parts: [{ ...makePart({ id: "a" }), color }] };
      expect(parseMap(JSON.stringify(blob))).toBeNull();
    }
  });

  it("gives a migrated schema-1 part no colour", () => {
    const { color: _color, ...legacy } = makeLegacyPart({ id: "a" });
    const parsed = parseMap(
      JSON.stringify({ schemaVersion: 1, parts: [legacy], connections: [] }),
    );
    expect(parsed?.parts[0].color).toBeNull();
    expect(parsed?.parts[0].active).toBe(false);
  });

  it("rejects a future schemaVersion", () => {
    const state = { ...emptyState(), schemaVersion: 3 as never };
    expect(parseMap(JSON.stringify(state))).toBeNull();
  });

  it("is idempotent: parsing its own output again changes nothing", () => {
    const raw = JSON.stringify(
      emptyState({
        parts: [makePart({ id: "a", feelings: ["Sad", "sad"] }), makePart({ id: "b" })],
        connections: [
          { id: "c1", sourceId: "a", targetId: "b", label: "protects" },
          { id: "c2", sourceId: "a", targetId: "b", label: "protects again" },
          { id: "c3", sourceId: "a", targetId: "ghost", label: "dangling" },
        ],
      }),
    );

    const once = parseMap(raw);
    // Without this, a parseMap that rejected the input would pass:
    // null stringifies to "null", which parses back to null.
    expect(once).not.toBeNull();
    expect(once?.parts[0].feelings).toEqual(["sad"]);
    expect(once?.connections.map((c) => c.id)).toEqual(["c1"]);

    const twice = parseMap(JSON.stringify(once));
    expect(twice).toEqual(once);
  });

  describe("field validation", () => {
    it("rejects a role outside the four", () => {
      const state = emptyState({
        parts: [makePart({ role: "protector" as never })],
      });
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    it("rejects x as a string", () => {
      const state = emptyState({
        parts: [{ ...makePart(), x: "0" as never, y: 0 }],
      });
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    it("accepts x as a number, including 0", () => {
      const state = emptyState({ parts: [makePart({ x: 0, y: 0 })] });
      const result = parseMap(JSON.stringify(state));
      expect(result?.parts[0].x).toBe(0);
      expect(result?.parts[0].y).toBe(0);
    });

    it("accepts x as null", () => {
      const state = emptyState({ parts: [makePart({ x: null, y: null })] });
      const result = parseMap(JSON.stringify(state));
      expect(result?.parts[0].x).toBeNull();
      expect(result?.parts[0].y).toBeNull();
    });

    it("rejects y as a string, as it does x", () => {
      const state = emptyState({
        parts: [{ ...makePart(), x: 0, y: "0" as never }],
      });
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    // One bad part among good ones, so a check that only needs *some* part to
    // be valid doesn't pass.
    it.each(["id", "name", "role"])("rejects a part whose %s isn't a string", (field) => {
      const state = validState({
        parts: [makePart({ id: "a" }), { ...makePart({ id: "b" }), [field]: 7 }],
      });
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    // Rejected, not silently dropped: a connection with no usable endpoint
    // means the blob isn't one this app wrote.
    it.each(["id", "sourceId", "targetId", "label"])(
      "rejects a connection whose %s isn't a string",
      (field) => {
        const good: Connection = { id: "c1", sourceId: "a", targetId: "b", label: "" };
        const state = validState({
          connections: [good, { ...good, id: "c2", [field]: 7 } as never],
        });
        expect(parseMap(JSON.stringify(state))).toBeNull();
      },
    );

    it.each([
      ["the whole blob", "null"],
      ["a part", JSON.stringify(validState({ parts: [null as never] }))],
      ["a connection", JSON.stringify(validState({ connections: [null as never] }))],
      ["a schema-1 part", JSON.stringify({ schemaVersion: 1, parts: [null], connections: [] })],
    ])("returns null rather than throwing when %s is JSON null", (_what, text) => {
      expect(parseMap(text)).toBeNull();
    });

    it("rejects active as anything but a boolean", () => {
      // `active` is its own field, not one more value of `status`.
      const state = validState({
        parts: [makePart({ id: "a" }), { ...makePart({ id: "b" }), active: "true" as never }],
      });
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    it("rejects a non-string feeling", () => {
      const state = emptyState({
        parts: [{ ...makePart(), feelings: ["sad", 1] as never }],
      });
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    it("rejects ownerName present but not a string", () => {
      const state = { ...emptyState(), ownerName: 42 as never };
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });
  });

  describe("clinician notes", () => {
    it("reads a part saved before clinician notes existed as having none", () => {
      const { clinicianNotes: _notes, ...withoutNotes } = makePart({ id: "a" });
      const result = parseMap(JSON.stringify(emptyState({ parts: [withoutNotes as never] })));
      expect(result?.parts[0].clinicianNotes).toEqual(emptyClinicianNotes());
    });

    it("keeps recorded answers, filling in any that are missing", () => {
      const part = { ...makePart({ id: "a" }), clinicianNotes: { needs: "rest" } };
      const result = parseMap(JSON.stringify(emptyState({ parts: [part as never] })));
      expect(result?.parts[0].clinicianNotes).toEqual({ ...emptyClinicianNotes(), needs: "rest" });
    });

    it.each([
      ["not an object", "rest"],
      ["null", null],
      ["an answer that isn't text", { needs: 3 }],
    ])("rejects notes that are %s", (_what, clinicianNotes) => {
      const state = emptyState({ parts: [{ ...makePart(), clinicianNotes: clinicianNotes as never }] });
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    it("gives a migrated schema-1 part empty notes, and checks any it has", () => {
      const { clinicianNotes: _notes, ...legacy } = makeLegacyPart({ id: "a" });
      const load = (part: object) =>
        parseMap(JSON.stringify({ schemaVersion: 1, parts: [part], connections: [] }));
      expect(load(legacy)?.parts[0].clinicianNotes).toEqual(emptyClinicianNotes());
      expect(load({ ...legacy, clinicianNotes: { needs: 1 } })).toBeNull();
    });
  });

  describe("blended", () => {
    it("reads a part saved before blended existed as not rated", () => {
      const { blended: _blended, ...withoutBlended } = makePart({ id: "a" });
      const result = parseMap(JSON.stringify(emptyState({ parts: [withoutBlended as never] })));
      expect(result?.parts[0].blended).toBeNull();
    });

    it.each([1, 10, null])("keeps a blended rating of %s", (blended) => {
      const state = emptyState({ parts: [makePart({ id: "a", blended })] });
      expect(parseMap(JSON.stringify(state))?.parts[0].blended).toBe(blended);
    });

    it.each([0, 11, 2.5, "5", true])("rejects a blended rating of %s", (blended) => {
      const state = emptyState({ parts: [{ ...makePart(), blended: blended as never }] });
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    it("leaves a migrated schema-1 part unrated, and checks one that has a rating", () => {
      const { blended: _blended, ...legacy } = makeLegacyPart({ id: "a" });
      const load = (part: object) =>
        parseMap(JSON.stringify({ schemaVersion: 1, parts: [part], connections: [] }));
      expect(load(legacy)?.parts[0].blended).toBeNull();
      expect(load({ ...legacy, blended: 4 })?.parts[0].blended).toBe(4);
      expect(load({ ...legacy, blended: 40 })).toBeNull();
    });
  });

  describe("burden", () => {
    it("reads a part saved before burden existed as having none recorded", () => {
      const { burden: _burden, ...withoutBurden } = makePart({ id: "a" });
      const result = parseMap(JSON.stringify(emptyState({ parts: [withoutBurden as never] })));
      expect(result?.parts[0].burden).toBe("");
    });

    it("keeps a recorded burden, line breaks and all", () => {
      const state = emptyState({ parts: [makePart({ id: "a", burden: "Too much\nNot enough" })] });
      expect(parseMap(JSON.stringify(state))?.parts[0].burden).toBe("Too much\nNot enough");
    });

    it("rejects a burden that isn't a string", () => {
      const state = emptyState({ parts: [{ ...makePart(), burden: 3 as never }] });
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    it("gives a migrated schema-1 part an empty burden", () => {
      const { burden: _burden, ...legacy } = makeLegacyPart({ id: "a" });
      const result = parseMap(
        JSON.stringify({ schemaVersion: 1, parts: [legacy], connections: [] }),
      );
      expect(result?.parts[0].burden).toBe("");
    });
  });

  describe("groups", () => {
    it("accepts a map with no groups field, as every older blob is", () => {
      const result = parseMap(JSON.stringify(validState()));
      expect(result).not.toBeNull();
      expect(result?.groups).toBeUndefined();
    });

    it.each(Object.keys(GROUP_COLORS) as GroupColor[])(
      "accepts every palette colour, here %s",
      (color) => {
        const state = validState({ groups: [makeGroup({ color })] });
        expect(parseMap(JSON.stringify(state))?.groups?.[0].color).toBe(color);
      },
    );

    it("keeps a valid group as written", () => {
      const group = makeGroup({ id: "g1", name: "Guards", color: "violet", memberIds: ["b", "a"] });
      expect(parseMap(JSON.stringify(validState({ groups: [group] })))?.groups).toEqual([group]);
    });

    it.each([
      ["groups is not an array", { groups: {} }],
      ["a group is null", { groups: [null] }],
      ["a group's id is not a string", { groups: [{ ...makeGroup(), id: 1 }] }],
      ["a group's name is not a string", { groups: [{ ...makeGroup(), name: null }] }],
      ["a group's colour is outside the palette", { groups: [{ ...makeGroup(), color: "#ff0000" }] }],
      ["a group's colour is not a string", { groups: [{ ...makeGroup(), color: 3 }] }],
      ["memberIds is not an array", { groups: [{ ...makeGroup(), memberIds: "a" }] }],
      ["a member id is not a string", { groups: [{ ...makeGroup(), memberIds: ["a", 2] }] }],
    ])("rejects the map when %s", (_what, overrides) => {
      const state = { ...validState(), ...overrides };
      expect(parseMap(JSON.stringify(state))).toBeNull();
    });

    it("drops members that aren't parts, and a member listed twice", () => {
      const state = validState({
        groups: [makeGroup({ memberIds: ["b", "gone", "a", "b"] })],
      });
      expect(parseMap(JSON.stringify(state))?.groups?.[0].memberIds).toEqual(["b", "a"]);
    });

    it("keeps a group that tidying leaves empty", () => {
      const state = validState({ groups: [makeGroup({ id: "g1", memberIds: ["gone"] })] });
      expect(parseMap(JSON.stringify(state))?.groups).toEqual([
        makeGroup({ id: "g1", memberIds: [] }),
      ]);
    });

    it("validates and tidies groups on a schema-1 map too", () => {
      const legacy = {
        schemaVersion: 1,
        parts: [makeLegacyPart({ id: "a" })],
        connections: [],
        groups: [makeGroup({ memberIds: ["a", "gone"] })],
      };
      expect(parseMap(JSON.stringify(legacy))?.groups?.[0].memberIds).toEqual(["a"]);
      expect(
        parseMap(JSON.stringify({ ...legacy, groups: [{ ...makeGroup(), color: "red" }] })),
      ).toBeNull();
    });
  });

  describe("schema-1 migration", () => {
    it("recovers status \"active\" into the active flag", () => {
      const legacy = {
        schemaVersion: 1,
        parts: [makeLegacyPart({ id: "a", status: "Active" })],
        connections: [],
      };
      const result = parseMap(JSON.stringify(legacy));
      expect(result?.schemaVersion).toBe(SCHEMA_VERSION);
      expect(result?.parts[0]).toMatchObject({ status: "", active: true });
    });

    it('trims and ignores case, turning "  ACTIVE " into active:true, status:""', () => {
      const legacy = {
        schemaVersion: 1,
        parts: [makeLegacyPart({ status: "  ACTIVE " })],
        connections: [],
      };
      const result = parseMap(JSON.stringify(legacy));
      expect(result?.parts[0].active).toBe(true);
      expect(result?.parts[0].status).toBe("");
    });

    it("leaves any other status untouched and inactive", () => {
      const legacy = {
        schemaVersion: 1,
        parts: [makeLegacyPart({ id: "a", status: "witnessed" })],
        connections: [],
      };
      const result = parseMap(JSON.stringify(legacy));
      expect(result?.parts[0]).toMatchObject({ status: "witnessed", active: false });
    });

    it("keeps a custom status's trimmed text and leaves active false", () => {
      const legacy = {
        schemaVersion: 1,
        parts: [makeLegacyPart({ status: "  Contemplative  " })],
        connections: [],
      };
      const result = parseMap(JSON.stringify(legacy));
      expect(result?.parts[0].active).toBe(false);
      expect(result?.parts[0].status).toBe("Contemplative");
    });

    it("rejects a schema-1 map with one malformed part among good ones", () => {
      const legacy = {
        schemaVersion: 1,
        parts: [makeLegacyPart({ id: "a" }), makeLegacyPart({ id: "b", x: "0" })],
        connections: [],
      };
      expect(parseMap(JSON.stringify(legacy))).toBeNull();
    });

    it("rejects a schema-1 map whose ownerName isn't a string", () => {
      const legacy = { schemaVersion: 1, parts: [], connections: [], ownerName: 42 };
      expect(parseMap(JSON.stringify(legacy))).toBeNull();
    });

    it("also normalizes feelings and cleans up connections on the migrated map", () => {
      const partA = makeLegacyPart({ id: "a", feelings: ["Sad", "sad"] });
      const partB = makeLegacyPart({ id: "b" });
      const connections: Connection[] = [
        { id: "c1", sourceId: "a", targetId: "b", label: "protects" },
        // Same direction twice - the second is dropped.
        { id: "c2", sourceId: "a", targetId: "b", label: "protects again" },
        // Dangling - "ghost" isn't a part.
        { id: "c3", sourceId: "a", targetId: "ghost", label: "dangling" },
      ];
      const legacy = { schemaVersion: 1, parts: [partA, partB], connections };
      const result = parseMap(JSON.stringify(legacy));

      expect(result?.parts[0].feelings).toEqual(["sad"]);
      expect(result?.connections).toEqual([
        { id: "c1", sourceId: "a", targetId: "b", label: "protects" },
      ]);
    });
  });
});

describe("loadState / saveState", () => {
  it("returns null when nothing has been stored", () => {
    expect(loadState()).toBeNull();
  });

  it("round-trips a saved map", () => {
    const state = validState();
    saveState(state);
    expect(loadState()).toEqual(state);
  });

  // The key is a contract with every browser that already holds a map, not
  // an implementation detail: renaming it would orphan all of them on the next
  // load. Pinning the literal is deliberate (see AGENTS.md, Testing).
  it("reads a map stored under the cairn.map.v1 key by an earlier session", () => {
    const state = validState();
    localStorage.setItem("cairn.map.v1", JSON.stringify(state));
    expect(loadState()).toEqual(state);
  });

  it("returns null for a corrupted blob rather than throwing", () => {
    localStorage.setItem("cairn.map.v1", "{not json");
    expect(loadState()).toBeNull();
  });

  it("never reads or writes the real map on the demo route", () => {
    saveState(validState());
    history.pushState({}, "", "/demo/");
    expect(loadState()).toBeNull();

    localStorage.clear();
    history.pushState({}, "", "/demo/");
    saveState(validState());
    history.pushState({}, "", "/");
    expect(loadState()).toBeNull();
  });

  it.each([
    ["/demo/", true],
    ["/demo", true],
    ["/cairn/demo/", true],
    ["/", false],
    ["/demonstration/", false],
    ["/demo/elsewhere", false],
  ])("treats %s as the demo route: %s", (path, expected) => {
    history.pushState({}, "", path);
    expect(isDemoRoute()).toBe(expected);
  });

  it("loadState returns null when getItem throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(loadState()).toBeNull();
  });

  it("saveState doesn't throw when setItem throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota full");
    });
    expect(() => saveState(emptyState())).not.toThrow();
  });
});

describe("saveStateDebounced", () => {
  // Real timers come back in the file-level afterEach.
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("coalesces a burst of writes into one, after the delay", () => {
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    saveStateDebounced(validState({ ownerName: "first" }));
    saveStateDebounced(validState({ ownerName: "second" }));
    expect(loadState()).toBeNull();

    vi.runAllTimers();

    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(loadState()?.ownerName).toBe("second");
  });

  it("doesn't save on the demo route, even after the timer fires", () => {
    history.pushState({}, "", "/demo/");
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    saveStateDebounced(emptyState());
    vi.runAllTimers();

    expect(setItemSpy).not.toHaveBeenCalled();
  });
});
