// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeGroup, makePart } from "../testParts";
import { ROLES, SECTOR_ROLES } from "../theme";
import Diagram from "./Diagram.svelte";

/**
 * The halo hover bands sit over open canvas round a grouped part. They must
 * act as canvas for everything but hover: a click there clears the selection
 * like the backdrop does, and a connector running into the part stays on top
 * of the band so its end can still be clicked.
 */
afterEach(() => cleanup());

const noop = (): void => {};

function renderMap() {
  const onclear = vi.fn();
  const parts = [
    makePart({ id: "fixer", name: "The Fixer", role: "manager" }),
    makePart({ id: "kid", name: "The Kid", role: "exile" }),
  ];
  const utils = render(Diagram, {
    props: {
      parts,
      connections: [{ id: "c1", sourceId: "fixer", targetId: "kid", label: "protects" }],
      groups: [makeGroup({ id: "g1", memberIds: ["fixer"] })],
      selectedPartId: "fixer",
      onselect: noop,
      onclear,
      onmove: noop,
      ontoggleactive: noop,
      onconnectcreate: noop,
      selectedConnectionId: null,
      onconnectselect: noop,
      onconnectlabel: noop,
      onconnectdelete: noop,
      onconnectclose: noop,
      activeFilter: null,
      activeOnlyFilter: false,
      tagFilter: [],
    },
  });
  return { ...utils, onclear };
}

function haloBand(container: HTMLElement): Element {
  const band = container.querySelector(".halo-hit");
  if (!band) throw new Error("Diagram drew no halo band");
  return band;
}

describe("Diagram halo bands", () => {
  it("clears the selection on a click, as the backdrop does", async () => {
    const { container, onclear } = renderMap();
    await fireEvent.click(haloBand(container));
    expect(onclear).toHaveBeenCalledTimes(1);
  });

  it("sit under the connectors, so a connector's end still takes the click", () => {
    const { container } = renderMap();
    const connector = container.querySelector(`path[aria-label="protects"]`);
    expect(connector).not.toBeNull();
    const order = haloBand(container).compareDocumentPosition(connector as Element);
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

/**
 * A personal colour replaces the role accent on its own node and nowhere
 * else (AGENTS.md). Connectors and the sector washes keep the role's colour,
 * so the role still reads from the map around a personalised part.
 */
const PERSONAL = "#33cc99";

function renderColouredMap() {
  const parts = [
    makePart({ id: "fixer", name: "The Fixer", role: "manager", color: PERSONAL }),
    makePart({ id: "kid", name: "The Kid", role: "exile" }),
  ];
  const connections = [{ id: "c1", sourceId: "fixer", targetId: "kid", label: "protects" }];
  return render(Diagram, {
    props: {
      parts,
      connections,
      selectedPartId: null,
      onselect: noop,
      onclear: noop,
      onmove: noop,
      ontoggleactive: noop,
      onconnectcreate: noop,
      selectedConnectionId: null,
      onconnectselect: noop,
      onconnectlabel: noop,
      onconnectdelete: noop,
      onconnectclose: noop,
      activeFilter: null,
      activeOnlyFilter: false,
      tagFilter: [],
    },
  });
}

function connectorStroke(container: HTMLElement): string | null {
  const path = container.querySelector(`path[aria-label="protects"]`);
  if (!path) throw new Error("Diagram rendered no connector");
  return path.getAttribute("stroke");
}

describe("Diagram with a personal colour", () => {
  it("draws the part in its own colour", () => {
    const { container } = renderColouredMap();
    const strokes = [...container.querySelectorAll(".node circle")].map((circle) =>
      circle.getAttribute("stroke"),
    );
    expect(strokes).toContain(PERSONAL);
  });

  it("keeps the role colour on the part's connector", () => {
    const { container } = renderColouredMap();
    expect(connectorStroke(container)).toBe(ROLES.manager.accent);
  });

  it("keeps the role colour on the sector washes", () => {
    const { container } = renderColouredMap();
    const fills = [...container.querySelectorAll("ellipse")].map((wash) =>
      wash.getAttribute("fill"),
    );
    expect(fills).toEqual(SECTOR_ROLES.map((role) => ROLES[role].wash.color));
    expect(fills).not.toContain(PERSONAL);
  });
});
