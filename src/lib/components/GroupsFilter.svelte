<script lang="ts">
  /**
   * The legend's Groups pill: filter the map to one group, and the way into
   * creating and editing groups. Its own component rather than a second
   * popover inside `Legend.svelte`, so each file keeps one dropdown's
   * open/close state. The dismiss mechanics are the same as Legend's.
   */
  import { GROUP_COLORS } from "../theme";
  import type { PartGroup } from "../types";

  interface Props {
    groups: readonly PartGroup[];
    /** A `PartGroup.id`, or null for no group filter. */
    groupFilter: string | null;
    onFilter: (groupId: string | null) => void;
    onEdit: (groupId: string) => void;
    onCreate: () => void;
    /** The group the pointer or focus is on in the list, or null on leaving. */
    onHighlight?: (groupId: string | null) => void;
  }

  const { groups, groupFilter, onFilter, onEdit, onCreate, onHighlight }: Props = $props();

  const current = $derived(groups.find((group) => group.id === groupFilter) ?? null);

  let open = $state(false);
  let trigger = $state<HTMLButtonElement | null>(null);
  let panel = $state<HTMLDivElement | null>(null);

  function close(options: { refocus: boolean } = { refocus: false }): void {
    open = false;
    onHighlight?.(null);
    if (options.refocus) trigger?.focus();
  }

  /**
   * On click rather than change: clicking the radio that is already checked
   * fires no change event, and it should still close the popover.
   */
  function choose(groupId: string | null): void {
    onFilter(groupId);
    close({ refocus: true });
  }

  /** Closing first, so the modal that opens next owns the focus. */
  function edit(groupId: string): void {
    close();
    onEdit(groupId);
  }

  function create(): void {
    close();
    onCreate();
  }

  $effect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panel?.contains(target) || trigger?.contains(target)) return;
      close();
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close({ refocus: true });
    };

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  });
</script>

<div class="dropdown">
  <button
    bind:this={trigger}
    type="button"
    class="pill"
    class:active={open || current !== null}
    aria-haspopup="true"
    aria-expanded={open}
    onclick={() => (open ? close() : (open = true))}
  >
    {#if current}
      <span
        class="dot"
        style:--dot={GROUP_COLORS[current.color].color}
        aria-hidden="true"
      ></span>
    {/if}
    <span class="pill-label">{current ? current.name : "Groups"}</span>
    <span class="chevron" class:open aria-hidden="true"></span>
  </button>

  {#if open}
    <div bind:this={panel} class="popover" role="group" aria-label="Groups">
      <p class="eyebrow">Filter by group</p>
      {#if groups.length === 0}
        <p class="empty">
          No groups yet. A group gathers parts that work as a team.
        </p>
      {:else}
        <div class="list">
          <label class="row">
            <input
              type="radio"
              name="group-filter"
              checked={groupFilter === null}
              onclick={() => choose(null)}
            />
            <span class="row-label">All groups</span>
          </label>
          {#each groups as group (group.id)}
            <!-- Pointing at a group lights its team up on the map, so the
                 list and the halos can be matched up without decoding colour. -->
            <div
              class="row"
              role="presentation"
              onpointerenter={() => onHighlight?.(group.id)}
              onpointerleave={() => onHighlight?.(null)}
              onfocusin={() => onHighlight?.(group.id)}
              onfocusout={() => onHighlight?.(null)}
            >
              <label class="row-choice">
                <input
                  type="radio"
                  name="group-filter"
                  checked={groupFilter === group.id}
                  onclick={() => choose(group.id)}
                />
                <span
                  class="dot"
                  style:--dot={GROUP_COLORS[group.color].color}
                  aria-hidden="true"
                ></span>
                <span class="row-label">{group.name}</span>
                <span class="row-count">{group.memberIds.length}</span>
              </label>
              <button
                type="button"
                class="edit"
                aria-label="Edit group {group.name}"
                onclick={() => edit(group.id)}
              >
                Edit
              </button>
            </div>
          {/each}
        </div>
      {/if}
      <button type="button" class="create" onclick={create}>+ New group</button>
    </div>
  {/if}
</div>

<style>
  .dropdown {
    position: relative;
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 0.625rem;
    max-width: 14rem;
    height: 36px;
    padding: 0 1.25rem;
    border: 1.3px solid var(--pill-border);
    border-radius: 18px;
    background: none;
    color: var(--text-muted);
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition:
      color 160ms ease,
      border-color 160ms ease;
  }

  .pill:hover,
  .pill.active {
    color: var(--text-bright);
    border-color: var(--text-muted);
  }

  .pill:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .pill-label {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .dot {
    width: 10px;
    height: 10px;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--dot);
  }

  .chevron {
    width: 0;
    height: 0;
    flex-shrink: 0;
    border-left: 4px solid transparent;
    border-right: 4px solid transparent;
    border-top: 5px solid currentColor;
    transition: transform 160ms ease;
  }

  .chevron.open {
    transform: rotate(180deg);
  }

  /* Anchored upward, like Legend's: the legend sits at the bottom of the
     viewport. */
  .popover {
    position: absolute;
    bottom: calc(100% + 8px);
    left: 0;
    z-index: 20;
    width: 240px;
    padding: 14px;
    border: 1px solid var(--pill-border);
    border-radius: 10px;
    background: var(--surface-raised);
    box-shadow:
      0 -16px 40px rgb(0 0 0 / 50%),
      0 -2px 8px rgb(0 0 0 / 40%);
  }

  .eyebrow {
    margin: 0 0 10px;
    color: var(--text-eyebrow);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1px;
    text-transform: uppercase;
  }

  .empty {
    margin: 0 0 10px;
    color: var(--text-muted);
    font-size: 12.5px;
    line-height: 1.45;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 16rem;
    overflow-y: auto;
  }

  .row,
  .row-choice {
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .row {
    padding: 6px 4px;
    border-radius: 6px;
    color: var(--text-primary);
    font-size: 13px;
    cursor: pointer;
    user-select: none;
  }

  .row-choice {
    cursor: pointer;
  }

  .row:hover {
    background: rgb(255 255 255 / 4%);
  }

  .row input[type="radio"] {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    accent-color: var(--focus-ring);
  }

  .row input:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .row-label {
    flex: 1 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .row-count {
    flex-shrink: 0;
    color: var(--text-muted);
    font-size: 11px;
  }

  .edit,
  .create {
    border: none;
    background: none;
    color: var(--text-muted);
    font-family: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .edit {
    flex-shrink: 0;
    padding: 2px 4px;
    font-size: 11.5px;
  }

  .create {
    margin-top: 8px;
    padding: 6px 4px;
    font-size: 12.5px;
  }

  .edit:hover,
  .create:hover {
    color: var(--text-bright);
  }

  .edit:focus-visible,
  .create:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
    border-radius: 4px;
  }

  @media (max-width: 720px), (max-height: 560px) {
    .pill {
      gap: 0.5rem;
      padding: 0 0.875rem;
    }
  }
</style>
