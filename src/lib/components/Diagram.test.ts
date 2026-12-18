// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import { makePart } from "../testParts";
import { ROLES, SECTOR_ROLES } from "../theme";
import Diagram from "./Diagram.svelte";

/**
 * A personal colour replaces the role accent on its own node and nowhere
 * else (AGENTS.md). Connectors and the sector washes keep the role's colour,
 * so the role still reads from the map around a personalised part.
 */
afterEach(() => cleanup());

const noop = (): void => {};
const PERSONAL = "#33cc99";

function renderMap() {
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
    const { container } = renderMap();
    const strokes = [...container.querySelectorAll(".node circle")].map((circle) =>
      circle.getAttribute("stroke"),
    );
    expect(strokes).toContain(PERSONAL);
  });

  it("keeps the role colour on the part's connector", () => {
    const { container } = renderMap();
    expect(connectorStroke(container)).toBe(ROLES.manager.accent);
  });

  it("keeps the role colour on the sector washes", () => {
    const { container } = renderMap();
    const fills = [...container.querySelectorAll("ellipse")].map((wash) =>
      wash.getAttribute("fill"),
    );
    expect(fills).toEqual(SECTOR_ROLES.map((role) => ROLES[role].wash.color));
    expect(fills).not.toContain(PERSONAL);
  });
});
