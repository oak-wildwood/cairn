// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import BlendedScale from "./BlendedScale.svelte";

afterEach(() => cleanup());

function renderScale(value: number | null) {
  const onchange = vi.fn();
  const utils = render(BlendedScale, { props: { value, onchange } });
  return { ...utils, onchange };
}

describe("BlendedScale", () => {
  it("offers one button per point, 1 to 10", () => {
    const { getAllByRole } = renderScale(null);
    const steps = getAllByRole("button", { pressed: false });
    expect(steps.map((step) => step.textContent?.trim())).toEqual(
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
    );
  });

  it("marks the rating pressed, and fills every point up to it", () => {
    const { getByRole, container } = renderScale(4);
    expect(getByRole("button", { name: "4 of 10" }).getAttribute("aria-pressed")).toBe("true");
    expect(getByRole("button", { name: "5 of 10" }).getAttribute("aria-pressed")).toBe("false");
    expect(container.querySelectorAll(".step.filled")).toHaveLength(4);
  });

  it("rates on a click", async () => {
    const { getByRole, onchange } = renderScale(null);
    await fireEvent.click(getByRole("button", { name: "7 of 10" }));
    expect(onchange).toHaveBeenCalledWith(7);
  });

  it("clears when the current rating is clicked again, or Clear is", async () => {
    const { getByRole, onchange } = renderScale(7);
    await fireEvent.click(getByRole("button", { name: "7 of 10" }));
    expect(onchange).toHaveBeenLastCalledWith(null);
    await fireEvent.click(getByRole("button", { name: "Clear rating" }));
    expect(onchange).toHaveBeenCalledTimes(2);
    expect(onchange).toHaveBeenLastCalledWith(null);
  });

  it("offers no Clear while unrated, and fills nothing", () => {
    const { queryByRole, container } = renderScale(null);
    expect(queryByRole("button", { name: "Clear rating" })).toBeNull();
    expect(container.querySelectorAll(".step.filled")).toHaveLength(0);
  });
});
