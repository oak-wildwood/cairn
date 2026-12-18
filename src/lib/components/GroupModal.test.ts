// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeGroup, makePart } from "../testParts";
import type { GroupColor, PartGroup } from "../types";
import GroupModal from "./GroupModal.svelte";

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

const PARTS = [
  makePart({ id: "fixer", name: "The Fixer" }),
  makePart({ id: "analyst", name: "The Analyst" }),
  makePart({ id: "kid", name: "The Kid", role: "exile" }),
];

function renderModal(
  group: PartGroup | null,
  initialMemberIds: string[] = [],
  defaultColor?: GroupColor,
) {
  const onsubmit = vi.fn();
  const ondelete = vi.fn();
  const utils = render(GroupModal, {
    props: {
      group,
      parts: PARTS,
      initialMemberIds,
      onsubmit,
      ondelete,
      oncancel: () => {},
      ...(defaultColor ? { defaultColor } : {}),
    },
  });
  return { ...utils, onsubmit, ondelete };
}

describe("GroupModal", () => {
  it("won't create a group until it has a name", async () => {
    const { getByRole, getByLabelText, onsubmit } = renderModal(null);
    const create = getByRole("button", { name: "Create group" }) as HTMLButtonElement;
    expect(create.disabled).toBe(true);

    await fireEvent.input(getByLabelText("Name"), { target: { value: "  " } });
    expect(create.disabled).toBe(true);

    await fireEvent.input(getByLabelText("Name"), { target: { value: "Guards" } });
    expect(create.disabled).toBe(false);
    await fireEvent.click(create);
    expect(onsubmit).toHaveBeenCalledWith({ name: "Guards", color: "teal", memberIds: [] });
  });

  it("returns members in map order, whatever order they were ticked in", async () => {
    const { getByRole, getByLabelText, onsubmit } = renderModal(null);
    await fireEvent.input(getByLabelText("Name"), { target: { value: "Guards" } });
    await fireEvent.click(getByRole("checkbox", { name: "The Kid" }));
    await fireEvent.click(getByRole("checkbox", { name: "The Fixer" }));
    await fireEvent.click(getByRole("radio", { name: "Violet" }));
    await fireEvent.click(getByRole("button", { name: "Create group" }));
    expect(onsubmit).toHaveBeenCalledWith({
      name: "Guards",
      color: "violet",
      memberIds: ["fixer", "kid"],
    });
  });

  it("starts a new group in the colour it was handed", async () => {
    const { getByRole, getByLabelText, onsubmit } = renderModal(null, [], "sky");
    expect((getByRole("radio", { name: "Sky" }) as HTMLInputElement).checked).toBe(true);
    await fireEvent.input(getByLabelText("Name"), { target: { value: "Guards" } });
    await fireEvent.click(getByRole("button", { name: "Create group" }));
    expect(onsubmit).toHaveBeenCalledWith({ name: "Guards", color: "sky", memberIds: [] });
  });

  it("keeps an existing group's own colour over the default", () => {
    const { getByRole } = renderModal(makeGroup({ color: "sage" }), [], "sky");
    expect((getByRole("radio", { name: "Sage" }) as HTMLInputElement).checked).toBe(true);
  });

  it("starts a new group with the members it was handed", () => {
    const { getByRole } = renderModal(null, ["analyst"]);
    expect((getByRole("checkbox", { name: "The Analyst" }) as HTMLInputElement).checked).toBe(true);
    expect((getByRole("checkbox", { name: "The Fixer" }) as HTMLInputElement).checked).toBe(false);
  });

  it("seeds an existing group, lets a member be unticked, and offers delete", async () => {
    const group = makeGroup({ id: "g1", name: "Guards", color: "sage", memberIds: ["fixer", "kid"] });
    const { getByRole, onsubmit, ondelete } = renderModal(group);

    await fireEvent.click(getByRole("checkbox", { name: "The Kid" }));
    await fireEvent.click(getByRole("button", { name: "Save" }));
    expect(onsubmit).toHaveBeenCalledWith({ name: "Guards", color: "sage", memberIds: ["fixer"] });

    await fireEvent.click(getByRole("button", { name: "Delete group" }));
    expect(ondelete).toHaveBeenCalledWith("g1");
  });

  it("offers no delete while creating", () => {
    const { queryByRole } = renderModal(null);
    expect(queryByRole("button", { name: "Delete group" })).toBeNull();
  });
});
