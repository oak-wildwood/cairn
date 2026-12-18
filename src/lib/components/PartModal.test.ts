// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyClinicianNotes } from "../clinicianNotes";
import { makePart } from "../testParts";
import PartModal from "./PartModal.svelte";

// jsdom has no `showModal` at all, so there is no original for `vi.spyOn`
// to wrap: assign one, and delete it again afterwards (see AGENTS.md).
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
});

afterEach(() => {
  cleanup();
  delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
});

describe("PartModal and clinician notes", () => {
  it("keeps a part's clinician notes when it is edited and saved", async () => {
    const notes = { ...emptyClinicianNotes(), needs: "rest", perceivedAge: "seven" };
    const part = makePart({ id: "kid", name: "The Kid", role: "exile", clinicianNotes: notes });
    const onsubmit = vi.fn();
    const { getByRole } = render(PartModal, {
      props: { part, parts: [part], onsubmit, oncancel: () => {} },
    });
    await fireEvent.click(getByRole("button", { name: "Save changes" }));
    expect(onsubmit).toHaveBeenCalledOnce();
    expect(onsubmit.mock.calls[0][0].clinicianNotes).toEqual(notes);
  });

  it("starts a new part with no answers", async () => {
    const onsubmit = vi.fn();
    const { getByRole, getByLabelText } = render(PartModal, {
      props: { part: null, parts: [], onsubmit, oncancel: () => {} },
    });
    await fireEvent.input(getByLabelText("Name"), { target: { value: "The Kid" } });
    await fireEvent.click(getByRole("button", { name: "Add part" }));
    expect(onsubmit.mock.calls[0][0].clinicianNotes).toEqual(emptyClinicianNotes());
  });
});

function renderModal(part = makePart({ id: "kid", name: "The Kid", role: "exile" })) {
  const onsubmit = vi.fn();
  const utils = render(PartModal, {
    props: { part, parts: [part], onsubmit, oncancel: () => {} },
  });
  return { ...utils, onsubmit };
}

describe("PartModal's burden field", () => {
  it("sits straight after Fears", () => {
    const { container } = renderModal();
    const labels = [...container.querySelectorAll("label")].map((label) => label.textContent?.trim());
    expect(labels.indexOf("Burden")).toBe(labels.indexOf("Fears") + 1);
  });

  it("is multi-line, and seeds from the part", () => {
    const { getByLabelText } = renderModal(makePart({ burden: "Too much" }));
    const field = getByLabelText("Burden");
    expect(field.tagName).toBe("TEXTAREA");
    expect((field as HTMLTextAreaElement).value).toBe("Too much");
  });

  it("saves the burden trimmed, keeping the line breaks inside it", async () => {
    const { getByLabelText, container, onsubmit } = renderModal();
    await fireEvent.input(getByLabelText("Burden"), {
      target: { value: "  Too much\nNot enough  " },
    });
    const form = container.querySelector("form");
    if (!form) throw new Error("PartModal rendered no form");
    await fireEvent.submit(form);
    expect(onsubmit).toHaveBeenCalledTimes(1);
    expect(onsubmit.mock.calls[0][0].burden).toBe("Too much\nNot enough");
  });
});
