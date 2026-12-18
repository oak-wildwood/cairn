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

function renderPanel(
  part: Part,
  // null leaves the handler out entirely; a default parameter can't, since
  // passing undefined would pick the default up again.
  oncliniciannotes: ((id: string) => void) | null = vi.fn(),
) {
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
      ...(oncliniciannotes ? { oncliniciannotes } : {}),
      brand: createRawSnippet(() => ({ render: () => "<span>Unblended</span>" })),
    },
  });
  return { ...utils, oncliniciannotes };
}

describe("PartDetailPanel's clinician notes", () => {
  it("invites a first look when nothing is answered", async () => {
    const { getByRole, getByText, oncliniciannotes } = renderPanel(makePart({ id: "kid" }));
    expect(getByText("Not started yet.")).toBeTruthy();
    await fireEvent.click(getByRole("button", { name: "Get to know this part" }));
    expect(oncliniciannotes).toHaveBeenCalledWith("kid");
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

  it("offers no wizard button where nothing can open the wizard", () => {
    const { queryByRole, getByText } = renderPanel(makePart(), null);
    expect(getByText("Not started yet.")).toBeTruthy();
    expect(queryByRole("button", { name: "Get to know this part" })).toBeNull();
  });

  it("offers a review once every question is answered", () => {
    const notes = emptyClinicianNotes();
    for (const key of Object.keys(notes) as (keyof typeof notes)[]) notes[key] = "yes";
    const { getByRole } = renderPanel(makePart({ clinicianNotes: notes }));
    expect(getByRole("button", { name: "Review answers" })).toBeTruthy();
  });
});
