// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makePart } from "../testParts";
import type { Part } from "../types";
import Legend from "./Legend.svelte";

afterEach(() => cleanup());

function renderLegend(parts: Part[], showRoleColors = false) {
  const onToggleRoleColors = vi.fn();
  const utils = render(Legend, { props: { parts, showRoleColors, onToggleRoleColors } });
  return { ...utils, onToggleRoleColors };
}

describe("Legend role colours switch", () => {
  it("is absent until a part has a colour of its own", () => {
    const { queryByRole } = renderLegend([makePart({ id: "a" })]);
    expect(queryByRole("button", { name: /Role colours/ })).toBeNull();
  });

  it("appears once one does, shows its state, and toggles", async () => {
    const { getByRole, onToggleRoleColors } = renderLegend(
      [makePart({ id: "a" }), makePart({ id: "b", color: "#5cc8b0" })],
      true,
    );
    const button = getByRole("button", { name: /Role colours/ });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    await fireEvent.click(button);
    expect(onToggleRoleColors).toHaveBeenCalledOnce();
  });

  it("reads as off while parts show their own colours", () => {
    const { getByRole } = renderLegend([makePart({ id: "b", color: "#5cc8b0" })], false);
    expect(getByRole("button", { name: /Role colours/ }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });
});
