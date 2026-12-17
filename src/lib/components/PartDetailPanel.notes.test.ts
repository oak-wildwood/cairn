// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyClinicianNotes } from "../clinicianNotes";
import { makePart } from "../testParts";
import type { Part } from "../types";
import PartDetailPanel from "./PartDetailPanel.svelte";

afterEach(() => cleanup());

const noop = (): void => {};

function renderPanel(part: Part, onclinicalnotes = vi.fn()) {
  const utils = render(PartDetailPanel, {
    intro: false,
    props: {
      part,
      connections: [],
      parts: [part],
      onclose: noop,
      onedit: noop,
      ondelete: noop,
      onfeelings: noop,
      ontoggleactive: noop,
      onclinicalnotes,
      brand: createRawSnippet(() => ({ render: () => "<span>Cairn</span>" })),
    },
  });
  return { ...utils, onclinicalnotes };
}

describe("PartDetailPanel's clinician notes", () => {
  it("invites a first look when nothing is answered", async () => {
    const { getByRole, getByText, onclinicalnotes } = renderPanel(makePart({ id: "kid" }));
    expect(getByText("Not started yet.")).toBeTruthy();
    await fireEvent.click(getByRole("button", { name: "Get to know this part" }));
    expect(onclinicalnotes).toHaveBeenCalledWith("kid");
  });

  it("lists the answers so far and offers to continue", () => {
    const { container, getByRole } = renderPanel(
      makePart({ clinicianNotes: { ...emptyClinicianNotes(), needs: "rest" } }),
    );
    const terms = [...container.querySelectorAll(".clinician dt")].map((dt) => dt.textContent);
    expect(terms).toEqual(["Needs"]);
    expect(container.querySelector(".clinician dd")?.textContent).toBe("rest");
    expect(getByRole("button", { name: "Continue (1 of 6 answered)" })).toBeTruthy();
  });

  it("offers a review once every question is answered", () => {
    const notes = emptyClinicianNotes();
    for (const key of Object.keys(notes) as (keyof typeof notes)[]) notes[key] = "yes";
    const { getByRole } = renderPanel(makePart({ clinicianNotes: notes }));
    expect(getByRole("button", { name: "Review answers" })).toBeTruthy();
  });
});
