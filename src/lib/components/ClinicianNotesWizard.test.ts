// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLINICIAN_QUESTIONS, emptyClinicianNotes } from "../clinicianNotes";
import { makePart } from "../testParts";
import type { ClinicianNotes } from "../types";
import ClinicianNotesWizard from "./ClinicianNotesWizard.svelte";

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

function renderWizard(notes: ClinicianNotes = emptyClinicianNotes()) {
  const onsave = vi.fn();
  const oncancel = vi.fn();
  const utils = render(ClinicianNotesWizard, {
    props: { part: makePart({ name: "The Kid", clinicianNotes: notes }), onsave, oncancel },
  });
  const prompt = (): string | null | undefined =>
    utils.container.querySelector("label.prompt")?.textContent;
  return { ...utils, onsave, oncancel, prompt };
}

describe("ClinicianNotesWizard", () => {
  it("starts at the first question for a fresh part, offering Skip", () => {
    const { prompt, getByRole } = renderWizard();
    expect(prompt()).toBe(CLINICIAN_QUESTIONS[0].prompt);
    expect(getByRole("button", { name: "Skip" })).toBeTruthy();
    expect((getByRole("button", { name: "Back" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("picks up at the first unanswered question", () => {
    const { prompt } = renderWizard({ ...emptyClinicianNotes(), perceivedAge: "6" });
    expect(prompt()).toBe(CLINICIAN_QUESTIONS[1].prompt);
  });

  it("walks forward and back, and saves every answer at the end", async () => {
    const { prompt, getByRole, getByLabelText, onsave } = renderWizard();
    await fireEvent.input(getByLabelText(CLINICIAN_QUESTIONS[0].prompt), {
      target: { value: "six" },
    });
    await fireEvent.click(getByRole("button", { name: "Next" }));
    expect(prompt()).toBe(CLINICIAN_QUESTIONS[1].prompt);
    await fireEvent.click(getByRole("button", { name: "Back" }));
    expect(prompt()).toBe(CLINICIAN_QUESTIONS[0].prompt);

    for (let step = 0; step < CLINICIAN_QUESTIONS.length - 1; step += 1) {
      await fireEvent.click(getByRole("button", { name: /^(Next|Skip)$/ }));
    }
    expect(prompt()).toBe(CLINICIAN_QUESTIONS.at(-1)?.prompt);
    expect(onsave).not.toHaveBeenCalled();
    await fireEvent.click(getByRole("button", { name: "Save" }));
    expect(onsave).toHaveBeenCalledWith({ ...emptyClinicianNotes(), perceivedAge: "six" });
  });

  it("saves part-way through", async () => {
    const { getByRole, getByLabelText, onsave } = renderWizard();
    await fireEvent.input(getByLabelText(CLINICIAN_QUESTIONS[0].prompt), {
      target: { value: "six" },
    });
    await fireEvent.click(getByRole("button", { name: "Save and stop here" }));
    expect(onsave).toHaveBeenCalledWith({ ...emptyClinicianNotes(), perceivedAge: "six" });
  });

  it("jumps to a question from its progress dot", async () => {
    const { prompt, getByRole } = renderWizard();
    await fireEvent.click(
      getByRole("button", { name: `Question 4: ${CLINICIAN_QUESTIONS[3].prompt}` }),
    );
    expect(prompt()).toBe(CLINICIAN_QUESTIONS[3].prompt);
  });

  it("closes without saving", async () => {
    const { getByRole, onsave, oncancel } = renderWizard();
    await fireEvent.click(getByRole("button", { name: "Close without saving" }));
    expect(oncancel).toHaveBeenCalledTimes(1);
    expect(onsave).not.toHaveBeenCalled();
  });

  it("moves on with Cmd or Ctrl+Enter, but plain Enter stays for a new line", async () => {
    const { prompt, getByLabelText } = renderWizard();
    const first = getByLabelText(CLINICIAN_QUESTIONS[0].prompt);
    await fireEvent.keyDown(first, { key: "Enter" });
    expect(prompt()).toBe(CLINICIAN_QUESTIONS[0].prompt);
    await fireEvent.keyDown(first, { key: "Enter", ctrlKey: true });
    expect(prompt()).toBe(CLINICIAN_QUESTIONS[1].prompt);
    await fireEvent.keyDown(getByLabelText(CLINICIAN_QUESTIONS[1].prompt), {
      key: "Enter",
      metaKey: true,
    });
    expect(prompt()).toBe(CLINICIAN_QUESTIONS[2].prompt);
  });

  it("only Enter moves on with a modifier held", async () => {
    const { prompt, getByLabelText } = renderWizard();
    await fireEvent.keyDown(getByLabelText(CLINICIAN_QUESTIONS[0].prompt), {
      key: "a",
      ctrlKey: true,
    });
    expect(prompt()).toBe(CLINICIAN_QUESTIONS[0].prompt);
  });

  it("cancels without saving when the dialog closes on Escape", async () => {
    const { container, onsave, oncancel } = renderWizard();
    const dialog = container.querySelector("dialog");
    expect(dialog).not.toBeNull();
    await fireEvent(dialog as HTMLDialogElement, new Event("close"));
    expect(oncancel).toHaveBeenCalledTimes(1);
    expect(onsave).not.toHaveBeenCalled();
  });
});
