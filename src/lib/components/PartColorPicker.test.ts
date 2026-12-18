// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PART_COLOR_SWATCHES } from "../theme";
import PartColorPicker from "./PartColorPicker.svelte";

afterEach(() => cleanup());

function renderPicker(value: string | null) {
  const onchange = vi.fn();
  const utils = render(PartColorPicker, { props: { value, onchange, roleAccent: "#8fa3e3" } });
  return { ...utils, onchange };
}

const [coral, amber] = PART_COLOR_SWATCHES;

describe("PartColorPicker", () => {
  it("starts on the role colour when the part has none", () => {
    const { getByRole } = renderPicker(null);
    expect((getByRole("radio", { name: "Role colour" }) as HTMLInputElement).checked).toBe(true);
    expect((getByRole("radio", { name: coral.label }) as HTMLInputElement).checked).toBe(false);
  });

  it("marks the part's swatch, and picks another", async () => {
    const { getByRole, onchange } = renderPicker(coral.color);
    expect((getByRole("radio", { name: coral.label }) as HTMLInputElement).checked).toBe(true);
    expect((getByRole("radio", { name: "Role colour" }) as HTMLInputElement).checked).toBe(false);
    await fireEvent.click(getByRole("radio", { name: amber.label }));
    expect(onchange).toHaveBeenCalledWith(amber.color);
  });

  it("goes back to the role colour", async () => {
    const { getByRole, onchange } = renderPicker(coral.color);
    await fireEvent.click(getByRole("radio", { name: "Role colour" }));
    expect(onchange).toHaveBeenCalledWith(null);
  });

  it("takes any colour from the custom picker", async () => {
    const { getByLabelText, onchange } = renderPicker(null);
    await fireEvent.change(getByLabelText("Any colour"), { target: { value: "#abcdef" } });
    expect(onchange).toHaveBeenCalledWith("#abcdef");
  });

  it("can pick white from the custom picker, which it does not open on", async () => {
    const { getByLabelText, onchange } = renderPicker(null);
    const custom = getByLabelText("Any colour") as HTMLInputElement;
    expect(custom.value).toBe("#8fa3e3");
    await fireEvent.change(custom, { target: { value: "#ffffff" } });
    expect(onchange).toHaveBeenCalledWith("#ffffff");
  });

  it("shows a custom colour on the custom picker, not on a swatch", () => {
    const { getByLabelText, getAllByRole } = renderPicker("#abcdef");
    expect((getByLabelText("Any colour") as HTMLInputElement).value).toBe("#abcdef");
    const checked = getAllByRole("radio").filter((radio) => (radio as HTMLInputElement).checked);
    expect(checked).toHaveLength(0);
  });
});
