import { emptyClinicianNotes } from "./clinicianNotes";
import type { Part, PartGroup } from "./types";

/**
 * A minimal, schema-valid part for tests that only care about a few fields.
 * Every free-text field defaults to "" and role defaults to "manager" so a
 * test only has to spell out what it's actually exercising.
 */
export function makePart(overrides: Partial<Part> = {}): Part {
  return {
    id: "test-part",
    name: "Test Part",
    role: "manager",
    description: "",
    feelings: [],
    bodyLocation: "",
    trigger: "",
    positiveIntention: "",
    fears: "",
    burden: "",
    origins: "",
    notes: "",
    status: "",
    active: false,
    color: null,
    clinicianNotes: emptyClinicianNotes(),
    blended: null,
    x: null,
    y: null,
    ...overrides,
  };
}

/** A minimal group, for tests about membership rather than presentation. */
export function makeGroup(overrides: Partial<PartGroup> = {}): PartGroup {
  return {
    id: "test-group",
    name: "Test Group",
    color: "teal",
    memberIds: [],
    ...overrides,
  };
}
