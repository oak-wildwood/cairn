// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import { makeGroup, makePart } from "../testParts";
import { GROUP_COLORS } from "../theme";
import type { Part, PartGroup, PartRole } from "../types";
import PartNode from "./PartNode.svelte";

/**
 * Only the wiring is tested here — which status dashes is `layout.ts`'s
 * `nodeStrokeDashArray`, tested on its own. This checks the node's circle
 * actually asks it, and asks it about nothing but status.
 */
afterEach(() => cleanup());

const noop = (): void => {};

function nodeDash(part: Part): string | null {
  const { container } = render(PartNode, {
    props: {
      part,
      position: { x: 0, y: 0 },
      selected: false,
      onselect: noop,
      onmove: noop,
      onconnectstart: noop,
      ontoggleactive: noop,
      dropTarget: false,
      drawing: false,
    },
  });
  // The node's own circle is the one drawn at the node radius with the glow
  // or the dash — the first `circle` directly inside the node group.
  const circle = container.querySelector("g.node > circle");
  if (!circle) throw new Error("PartNode rendered no circle");
  const dash = circle.getAttribute("stroke-dasharray");
  cleanup();
  return dash;
}

const ROLES: readonly PartRole[] = ["manager", "firefighter", "exile", "unknown"];

describe("PartNode editable", () => {
  function renderNode(editable: boolean, onmove: () => void = noop): HTMLElement {
    const { container } = render(PartNode, {
      props: {
        part: makePart(),
        position: { x: 0, y: 0 },
        selected: false,
        onselect: noop,
        onmove,
        onconnectstart: noop,
        ontoggleactive: noop,
        dropTarget: false,
        drawing: false,
        editable,
      },
    });
    return container;
  }

  it("has connection handles on a computer", () => {
    expect(renderNode(true).querySelectorAll(".handle")).toHaveLength(4);
  });

  it("has no connection handles on a phone, but keeps the active badge", () => {
    const container = renderNode(false);
    expect(container.querySelectorAll(".handle")).toHaveLength(0);
    expect(container.querySelector("[data-tour='node-active-toggle']")).not.toBeNull();
  });
});

describe("PartNode stroke dash", () => {
  it("dashes an emerging or unwitnessed part in every role, whatever the case", () => {
    for (const role of ROLES) {
      for (const status of ["emerging", "Emerging", "UNWITNESSED"]) {
        expect(nodeDash(makePart({ role, status }))).toBe("3 4");
      }
    }
  });

  it("leaves every other part solid, including an unknown one", () => {
    for (const role of ROLES) {
      for (const status of ["", "witnessed"]) {
        expect(nodeDash(makePart({ role, status, active: true }))).toBeNull();
      }
    }
  });
});

describe("PartNode group halos", () => {
  function renderWithGroups(memberOf: readonly PartGroup[]): HTMLElement {
    const { container } = render(PartNode, {
      props: {
        part: makePart({ id: "a", name: "The Fixer" }),
        position: { x: 0, y: 0 },
        selected: false,
        onselect: noop,
        onmove: noop,
        onconnectstart: noop,
        ontoggleactive: noop,
        dropTarget: false,
        drawing: false,
        memberOf,
      },
    });
    return container;
  }

  it("draws one halo per group, in that group's colour", () => {
    const container = renderWithGroups([
      makeGroup({ id: "g1", color: "sage", memberIds: ["a"] }),
      makeGroup({ id: "g2", color: "violet", memberIds: ["a"] }),
    ]);
    const halos = [...container.querySelectorAll("path.halo")];
    expect(halos.map((halo) => halo.getAttribute("stroke"))).toEqual([
      GROUP_COLORS.sage.color,
      GROUP_COLORS.violet.color,
    ]);
  });

  it("draws no halo for a part in no group", () => {
    expect(renderWithGroups([]).querySelectorAll("path.halo")).toHaveLength(0);
  });

  it("names its groups to assistive technology", () => {
    const container = renderWithGroups([
      makeGroup({ id: "g1", name: "Guards", memberIds: ["a"] }),
    ]);
    const label = container.querySelector("g.node")?.getAttribute("aria-label");
    expect(label).toBe("The Fixer, manager, in group Guards");
  });
});
