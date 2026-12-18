// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import MapMenu from "./MapMenu.svelte";

afterEach(() => cleanup());

const noop = (): void => {};

function renderMenu(blendedStyle: "tide" | "constellation") {
  const onBlendedStyle = vi.fn();
  const utils = render(MapMenu, {
    props: {
      onBackUp: noop,
      onRestore: noop,
      onStartFresh: noop,
      onStartTour: noop,
      blendedStyle,
      onBlendedStyle,
    },
  });
  return { ...utils, onBlendedStyle };
}

describe("MapMenu blended style setting", () => {
  it("shows the current style as checked", async () => {
    const { getByRole } = renderMenu("constellation");
    await fireEvent.click(getByRole("button", { name: "Menu" }));
    expect(getByRole("menuitemradio", { name: "Constellation" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    expect(getByRole("menuitemradio", { name: "Tide" }).getAttribute("aria-checked")).toBe(
      "false",
    );
  });

  it("reports a pick, and stays open so the map can be seen changing", async () => {
    const { getByRole, queryByRole, onBlendedStyle } = renderMenu("tide");
    await fireEvent.click(getByRole("button", { name: "Menu" }));
    await fireEvent.click(getByRole("menuitemradio", { name: "Constellation" }));
    expect(onBlendedStyle).toHaveBeenCalledExactlyOnceWith("constellation");
    expect(queryByRole("menu")).not.toBeNull();
  });
});
