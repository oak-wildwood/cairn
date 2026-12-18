// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import BlendedScale from "./BlendedScale.svelte";

afterEach(() => cleanup());

function renderScale(value: number | null) {
  const onchange = vi.fn();
  const utils = render(BlendedScale, { props: { value, onchange } });
  const slider = utils.getByRole("slider", { name: "How blended" }) as HTMLInputElement;
  return { ...utils, onchange, slider };
}

describe("BlendedScale", () => {
  it("is a slider with ten stops, 1 to 10, with a tick for each", () => {
    const { slider, container } = renderScale(null);
    expect([slider.min, slider.max, slider.step]).toEqual(["1", "10", "1"]);
    expect([...container.querySelectorAll(".tick")].map((tick) => tick.textContent)).toEqual(
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
    );
  });

  it("shows the rating as a number, and to a screen reader", () => {
    const { slider, container } = renderScale(6);
    expect(slider.value).toBe("6");
    expect(slider.getAttribute("aria-valuetext")).toBe("6 of 10");
    expect(container.querySelector(".readout")?.textContent?.replace(/\s+/g, " ").trim()).toBe(
      "6 / 10",
    );
    expect(slider.classList.contains("unrated")).toBe(false);
    expect(container.querySelectorAll(".tick.reached")).toHaveLength(6);
  });

  it("never shows an unrated part as a 1", () => {
    const { slider, container, queryByRole } = renderScale(null);
    expect(slider.getAttribute("aria-valuetext")).toBe("Not rated");
    expect(container.querySelector(".readout")?.textContent?.trim()).toBe("Not rated");
    expect(slider.classList.contains("unrated")).toBe(true);
    expect(container.querySelectorAll(".tick.reached")).toHaveLength(0);
    expect(queryByRole("button", { name: "Clear rating" })).toBeNull();
  });

  it("rates live at every stop while dragging, so the map follows the thumb", async () => {
    const { slider, container, onchange } = renderScale(3);
    await fireEvent.input(slider, { target: { value: "5" } });
    expect(onchange).toHaveBeenLastCalledWith(5);
    expect(container.querySelector(".readout strong")?.textContent).toBe("5");
    await fireEvent.input(slider, { target: { value: "8" } });
    expect(onchange).toHaveBeenLastCalledWith(8);
    expect(container.querySelector(".readout strong")?.textContent).toBe("8");
    expect(onchange).toHaveBeenCalledTimes(2);
  });

  it("rates on a click at the stop an unrated slider rests on", async () => {
    // The browser fires no change for that click, since the value is the same.
    const { slider, onchange } = renderScale(null);
    await fireEvent.pointerUp(slider);
    expect(onchange).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("leaves a rated slider's release to the change event", async () => {
    const { slider, onchange } = renderScale(5);
    await fireEvent.pointerUp(slider);
    expect(onchange).not.toHaveBeenCalled();
  });

  it("rates from the first key press when unrated, rather than stepping past 1", async () => {
    const right = renderScale(null);
    await fireEvent.keyDown(right.slider, { key: "ArrowRight" });
    expect(right.onchange).toHaveBeenCalledExactlyOnceWith(1);
    cleanup();

    const end = renderScale(null);
    await fireEvent.keyDown(end.slider, { key: "End" });
    expect(end.onchange).toHaveBeenCalledExactlyOnceWith(10);
  });

  it("leaves arrow keys to the browser once rated", async () => {
    const { slider, onchange } = renderScale(4);
    const event = new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true });
    slider.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(onchange).not.toHaveBeenCalled();
  });

  it("clears with the Clear button, or Delete", async () => {
    const { getByRole, onchange } = renderScale(7);
    await fireEvent.click(getByRole("button", { name: "Clear rating" }));
    expect(onchange).toHaveBeenLastCalledWith(null);
    cleanup();

    const again = renderScale(7);
    await fireEvent.keyDown(again.slider, { key: "Delete" });
    expect(again.onchange).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("reports nothing when a release lands on the rating it already had", async () => {
    const { slider, onchange } = renderScale(5);
    await fireEvent.change(slider, { target: { value: "5" } });
    expect(onchange).not.toHaveBeenCalled();
  });
});
