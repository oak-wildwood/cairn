<script lang="ts">
  /**
   * Create or edit a group: its name, its halo colour, and which parts are
   * in it. Delete lives here too, unlike parts (whose Delete is on the detail
   * panel), because a group has no panel of its own to put it on.
   */
  import { untrack } from "svelte";
  import { GROUP_COLORS, ROLES } from "../theme";
  import type { GroupColor, Part, PartGroup } from "../types";

  export interface GroupDraft {
    name: string;
    color: GroupColor;
    memberIds: string[];
  }

  interface Props {
    /** The group being edited, or null to create one. */
    group: PartGroup | null;
    parts: readonly Part[];
    /** Members ticked when creating, e.g. the part whose panel asked. */
    initialMemberIds?: readonly string[];
    /** The colour a new group starts on; see `nextGroupColor`. */
    defaultColor?: GroupColor;
    onsubmit: (draft: GroupDraft) => void;
    ondelete?: (id: string) => void;
    oncancel: () => void;
  }

  const {
    group,
    parts,
    initialMemberIds = [],
    defaultColor = "teal",
    onsubmit,
    ondelete,
    oncancel,
  }: Props = $props();

  const COLOR_KEYS = Object.keys(GROUP_COLORS) as GroupColor[];

  /**
   * A snapshot, as in `PartModal`: seeded once and written back only on
   * submit, so Cancel leaves the store alone. `App.svelte` keys this modal.
   */
  const initial = untrack(() => ({
    group,
    memberIds: group?.memberIds ?? initialMemberIds,
    color: group?.color ?? defaultColor,
  }));

  let name = $state(initial.group?.name ?? "");
  let color = $state<GroupColor>(initial.color);
  let memberIds = $state<string[]>([...initial.memberIds]);

  let dialog = $state<HTMLDialogElement | null>(null);
  let input = $state<HTMLInputElement | null>(null);

  const canSave = $derived(name.trim() !== "");

  /** See `StartFreshModal` for why the field is focused explicitly. */
  $effect(() => {
    dialog?.showModal();
    input?.focus();
  });

  function toggleMember(id: string, checked: boolean): void {
    memberIds = checked
      ? [...memberIds, id]
      : memberIds.filter((member) => member !== id);
  }

  function handleSubmit(event: SubmitEvent): void {
    event.preventDefault();
    if (!canSave) return;
    // Members go back in map order rather than click order, so the list
    // reads the same way the next time this opens.
    const chosen = parts
      .filter((part) => memberIds.includes(part.id))
      .map((part) => part.id);
    onsubmit({ name, color, memberIds: chosen });
  }
</script>

<dialog
  bind:this={dialog}
  onclose={oncancel}
  aria-label={group ? `Edit group ${group.name}` : "New group"}
>
  <form method="dialog" class="form" onsubmit={handleSubmit}>
    <h2 class="title">{group ? "Edit group" : "New group"}</h2>
    <p class="body">
      Parts that work as a team — say, several protectors guarding the same
      exile. Members get a halo in the group's colour.
    </p>

    <label class="label" for="group-name">Name</label>
    <input
      bind:this={input}
      id="group-name"
      class="input"
      bind:value={name}
      placeholder="e.g. The guards"
      autocomplete="off"
      data-1p-ignore
      data-lpignore="true"
    />

    <fieldset class="fieldset">
      <legend class="label">Colour</legend>
      <div class="swatches">
        {#each COLOR_KEYS as key (key)}
          <label class="swatch" title={GROUP_COLORS[key].label}>
            <input
              type="radio"
              name="group-color"
              value={key}
              checked={color === key}
              onchange={() => (color = key)}
              aria-label={GROUP_COLORS[key].label}
            />
            <span
              class="swatch-dot"
              style:--swatch={GROUP_COLORS[key].color}
              aria-hidden="true"
            ></span>
          </label>
        {/each}
      </div>
    </fieldset>

    <fieldset class="fieldset">
      <legend class="label">Parts in this group</legend>
      {#if parts.length === 0}
        <p class="hint">There are no parts on the map yet.</p>
      {:else}
        <div class="members">
          {#each parts as part (part.id)}
            <label class="member">
              <input
                type="checkbox"
                checked={memberIds.includes(part.id)}
                onchange={(event) => toggleMember(part.id, event.currentTarget.checked)}
              />
              <span
                class="role-dot"
                style:--dot={ROLES[part.role].accent}
                aria-hidden="true"
              ></span>
              <span class="member-name">{part.name}</span>
            </label>
          {/each}
        </div>
      {/if}
    </fieldset>

    <div class="actions">
      {#if group && ondelete}
        <button
          class="button danger"
          type="button"
          onclick={() => ondelete(group.id)}
        >
          Delete group
        </button>
      {/if}
      <span class="spacer"></span>
      <button class="button" type="button" onclick={oncancel}>Cancel</button>
      <button class="button primary" type="submit" disabled={!canSave}>
        {group ? "Save" : "Create group"}
      </button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(28rem, calc(100vw - 2rem));
    max-height: calc(100vh - 2rem);
    padding: 0;
    border: 1px solid var(--pill-border);
    border-radius: 14px;
    background: #12141f;
    color: var(--text-primary);
  }

  dialog::backdrop {
    background: rgb(6 7 12 / 66%);
  }

  .form {
    display: flex;
    flex-direction: column;
    padding: 1.5rem;
  }

  .title {
    margin: 0 0 0.625rem;
    color: var(--text-bright);
    font-family: var(--font-display);
    font-size: 24px;
    font-style: italic;
    font-weight: 500;
  }

  .body {
    margin: 0 0 1.25rem;
    color: var(--text-muted);
    font-size: var(--body-text-size);
    line-height: var(--body-text-line-height);
  }

  .label {
    margin-bottom: 0.4375rem;
    padding: 0;
    color: var(--text-eyebrow);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 1.4px;
    text-transform: uppercase;
  }

  .input {
    height: 38px;
    padding: 0 0.75rem;
    border: 1px solid var(--pill-border);
    border-radius: 8px;
    background: rgb(255 255 255 / 3%);
    color: var(--text-primary);
    font-family: inherit;
    font-size: 14px;
  }

  .input:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
  }

  .fieldset {
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin: 1.25rem 0 0;
    padding: 0;
    border: none;
  }

  .swatches {
    display: flex;
    gap: 0.625rem;
  }

  .swatch {
    position: relative;
    display: inline-flex;
    cursor: pointer;
  }

  /* The radio stays in the accessibility tree and takes focus; only its
     native box is hidden, behind the swatch drawn for it. */
  .swatch input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .swatch-dot {
    width: 26px;
    height: 26px;
    border: 2px solid transparent;
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: inset 0 0 0 2px #12141f;
  }

  .swatch input:checked + .swatch-dot {
    border-color: var(--text-bright);
  }

  .swatch input:focus-visible + .swatch-dot {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .members {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 14rem;
    overflow-y: auto;
  }

  .member {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 4px;
    border-radius: 6px;
    font-size: 13px;
    cursor: pointer;
    user-select: none;
  }

  .member:hover {
    background: rgb(255 255 255 / 4%);
  }

  .member input {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    accent-color: var(--focus-ring);
  }

  .role-dot {
    width: 9px;
    height: 9px;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--dot);
  }

  .member-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hint {
    margin: 0;
    color: var(--text-muted);
    font-size: 12px;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    margin-top: 1.5rem;
  }

  .spacer {
    flex: 1 1 auto;
  }

  .button {
    height: 36px;
    padding: 0 1.25rem;
    border: 1.3px solid var(--button-border);
    border-radius: 18px;
    background: none;
    color: var(--text-muted);
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition:
      color 160ms ease,
      border-color 160ms ease;
  }

  .button:hover:not(:disabled) {
    color: var(--text-primary);
    border-color: var(--text-muted);
  }

  .button.primary {
    color: var(--text-bright);
  }

  .button.danger {
    padding: 0 0.875rem;
    border-color: transparent;
  }

  .button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
