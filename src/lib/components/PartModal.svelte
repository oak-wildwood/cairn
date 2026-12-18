<script lang="ts">
  import { emptyClinicianNotes } from "../clinicianNotes";
  import BlendedScale from "./BlendedScale.svelte";
  import { untrack } from "svelte";
  import FeelingsMultiSelect from "./FeelingsMultiSelect.svelte";
  import PartColorPicker from "./PartColorPicker.svelte";
  import { ROLES } from "../theme";
  import { feelingCounts } from "../feelings";
  import type { Part, PartDraft, PartRole } from "../types";

  interface Props {
    /** The part being edited, or null when adding a new one. */
    part: Part | null;
    /** The rest of the map, for the feelings vocabulary `FeelingsMultiSelect`
     * suggests from. */
    parts: readonly Part[];
    onsubmit: (draft: PartDraft) => void;
    oncancel: () => void;
  }

  const { part, parts, onsubmit, oncancel }: Props = $props();

  const tagCounts = $derived(feelingCounts(parts));

  /**
   * Spread onto every free-text field: password managers and form fillers
   * otherwise mistake fields like "Name" or "Status" for login credentials.
   */
  const NO_AUTOFILL = {
    "data-1p-ignore": true,
    "data-lpignore": "true",
    "data-bwignore": "true",
  } as const;

  const ROLE_OPTIONS: readonly { value: PartRole; label: string }[] = [
    { value: "unknown", label: "Unknown — noticed, not yet identified" },
    { value: "manager", label: "Manager — keeps things under control" },
    { value: "firefighter", label: "Firefighter — reacts when pain breaks through" },
    { value: "exile", label: "Exile — carries the hurt being protected" },
  ];

  /**
   * The form is a snapshot, not a live view: it seeds from the part once and
   * only writes back on submit, so a cancelled edit leaves the store alone.
   * `untrack` says that explicitly — without it Svelte reasonably warns that
   * these reads capture only the initial value. `App.svelte` keys the modal,
   * so a different part remounts it rather than reusing this state.
   */
  const initial = untrack(() => part);

  let name = $state(initial?.name ?? "");
  let role = $state<PartRole | "">(initial?.role ?? "unknown");
  let status = $state(initial?.status ?? "");
  let active = $state(initial?.active ?? true);
  let color = $state<string | null>(initial?.color ?? null);
  let blended = $state<number | null>(initial?.blended ?? null);

  /**
   * Suggestions for how well this part is known, not a fixed list: `status`
   * is free text by design, and "emerging"/"unwitnessed" only change how a
   * node is drawn — they don't constrain what can be typed. "Active" isn't
   * offered here — it's a separate flag now, since it describes whether a
   * part is currently showing up rather than how well it's known.
   *
   * "Witnessed"/"unwitnessed" name a specific step in IFS exile work — Self
   * hearing an exile's story — so they're only suggested for that role.
   * Protectors are worked with differently: their trust-building step is
   * "befriending" (one of the 6 F's), not witnessing, so managers and
   * firefighters get "befriended" as their analog. "Emerging" describes a
   * part not yet fully known or differentiated, which can be true before a
   * role is even settled, so every role gets it.
   */
  const statusSuggestions = $derived(
    role === "exile"
      ? ["emerging", "witnessed", "unwitnessed"]
      : role === "manager" || role === "firefighter"
        ? ["emerging", "befriended"]
        : ["emerging"],
  );

  /**
   * Role-specific popover copy: advice on what to consider for this role's
   * status, plus the term progression the suggestions above offer. Framed as
   * what to look for, not as a correction of the other role's terms — a
   * protector's guidance shouldn't be defined by what an exile's isn't.
   */
  const statusGuidance = $derived<{ lead: string; steps: string | null }>(
    role === "exile"
      ? {
          lead: "Consider how much Self has heard this exile's story so far — IFS calls that witnessing.",
          steps: "unwitnessed → emerging → witnessed",
        }
      : role === "manager" || role === "firefighter"
        ? {
            lead: "Consider how much this protector trusts Self so far — built through befriending, one of the 6 F's.",
            steps: "emerging → befriended",
          }
        : {
            lead: "Pick a role to see status options: exiles track witnessing, protectors track befriending.",
            steps: null,
          },
  );

  /** Kept in step with the width the popover is rendered at, so clamping to the viewport stays exact. */
  const STATUS_HELP_WIDTH = 260;

  let statusHelpOpen = $state(false);
  let statusHelpButton = $state<HTMLButtonElement | null>(null);
  let statusHelpPos = $state({ top: 0, left: 0 });

  function toggleStatusHelp(): void {
    statusHelpOpen = !statusHelpOpen;
  }

  /**
   * `position: fixed`, placed from the button's own rect, rather than an
   * absolutely-positioned child: `.body` scrolls (`overflow-y: auto`), which
   * per spec computes its `overflow-x` to `auto` too, so a centered child
   * wide enough to cross the field's left edge got silently clipped there.
   */
  $effect(() => {
    if (!statusHelpOpen || !statusHelpButton) return;
    const rect = statusHelpButton.getBoundingClientRect();
    const width = STATUS_HELP_WIDTH;
    const margin = 8;
    const left = Math.max(margin, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - margin));
    statusHelpPos = { top: rect.top - margin, left };
  });

  $effect(() => {
    if (!statusHelpOpen) return;
    function handlePointerDown(event: PointerEvent): void {
      if (statusHelpButton?.contains(event.target as Node)) return;
      statusHelpOpen = false;
    }
    function handleKeydown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.stopPropagation();
        statusHelpOpen = false;
      }
    }
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeydown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeydown);
    };
  });
  let feelings = $state<string[]>(initial?.feelings ?? []);
  let description = $state(initial?.description ?? "");
  let bodyLocation = $state(initial?.bodyLocation ?? "");
  let trigger = $state(initial?.trigger ?? "");
  let positiveIntention = $state(initial?.positiveIntention ?? "");
  let fears = $state(initial?.fears ?? "");
  let burden = $state(initial?.burden ?? "");
  let origins = $state(initial?.origins ?? "");
  let notes = $state(initial?.notes ?? "");

  let dialog = $state<HTMLDialogElement | null>(null);
  let nameInput = $state<HTMLInputElement | null>(null);

  /**
   * `showModal()` rather than an `open` attribute: it brings the focus trap,
   * the inert backdrop and Escape-to-close that a hand-rolled overlay would
   * otherwise have to reimplement.
   *
   * Focus then moves to the first field explicitly. Left alone, Chrome hands
   * it to the scrolling body instead — which lands a focus ring on the whole
   * form and starts the keyboard user one tab away from where they want to be.
   */
  $effect(() => {
    dialog?.showModal();
    nameInput?.focus();
  });

  function handleSubmit(event: SubmitEvent): void {
    event.preventDefault();
    // `required` on the inputs means the browser blocks submit before this,
    // but the union type still has to be narrowed for the draft.
    if (role === "") return;

    onsubmit({
      name: name.trim(),
      role,
      status: status.trim(),
      active,
      blended,
      feelings,
      description: description.trim(),
      bodyLocation: bodyLocation.trim(),
      trigger: trigger.trim(),
      positiveIntention: positiveIntention.trim(),
      fears: fears.trim(),
      burden: burden.trim(),
      origins: origins.trim(),
      notes: notes.trim(),
      color,
      // Edited through their own wizard, not this form, so carried through
      // untouched.
      clinicianNotes: part?.clinicianNotes ?? emptyClinicianNotes(),
      // An existing part keeps whatever position it was dragged to; a new one
      // is null/null so `computeLayout` places it in its sector.
      x: part?.x ?? null,
      y: part?.y ?? null,
    });
  }
</script>

<dialog bind:this={dialog} onclose={oncancel} aria-label={part ? "Edit part" : "Add a part"}>
  <form method="dialog" class="form" onsubmit={handleSubmit}>
    <header class="head">
      <h2 class="title">{part ? `Edit ${part.name}` : "Add a part"}</h2>
    </header>

    <div class="body">
      <div class="row">
        <p class="field">
          <label for="part-name">Name</label>
          <input
            id="part-name"
            bind:this={nameInput}
            bind:value={name}
            required
            autocomplete="off"
            {...NO_AUTOFILL}
            placeholder="e.g., The Anxious Part, Inner Critic"
          />
        </p>

        <p class="field">
          <label for="part-role">Role</label>
          <select id="part-role" bind:value={role} required>
            <option value="" disabled>Choose a role…</option>
            {#each ROLE_OPTIONS as option (option.value)}
              <option value={option.value}>{option.label}</option>
            {/each}
          </select>
        </p>
      </div>

      <div class="field">
        <span class="field-label">Colour</span>
        <PartColorPicker
          value={color}
          onchange={(next) => (color = next)}
          roleAccent={ROLES[role === "" ? "unknown" : role].accent}
        />
      </div>

      <p class="field checkbox-field">
        <label class="checkbox-label" for="part-active">
          <input type="checkbox" id="part-active" bind:checked={active} />
          Active this week
        </label>
      </p>

      <div class="field">
        <span class="field-label">How blended</span>
        <BlendedScale
          value={blended}
          onchange={(value) => (blended = value)}
          label="How blended"
        />
      </div>

      <div class="row">
        <p class="field">
          <span class="field-label-row">
            <label for="part-status">Status</label>
            <button
              type="button"
              class="help"
              bind:this={statusHelpButton}
              aria-label="Status guidance"
              aria-expanded={statusHelpOpen}
              onclick={toggleStatusHelp}
            >
              <span aria-hidden="true">?</span>
            </button>
            {#if statusHelpOpen}
              <span
                class="tooltip"
                role="tooltip"
                style="top: {statusHelpPos.top}px; left: {statusHelpPos.left}px; width: {STATUS_HELP_WIDTH}px;"
              >
                <span class="tooltip-lead">{statusGuidance.lead}</span>
                {#if statusGuidance.steps}
                  <span class="tooltip-steps">{statusGuidance.steps}</span>
                {/if}
              </span>
            {/if}
          </span>
          <input
            id="part-status"
            bind:value={status}
            list="part-status-options"
            autocomplete="off"
            {...NO_AUTOFILL}
          />
          <datalist id="part-status-options">
            {#each statusSuggestions as suggestion (suggestion)}
              <option value={suggestion}></option>
            {/each}
          </datalist>
        </p>

        <p class="field">
          <span class="field-label">Feelings</span>
          <FeelingsMultiSelect
            tagCounts={tagCounts}
            selected={feelings}
            onChange={(tags) => (feelings = tags)}
            allowCreate
            label="Add feelings"
            eyebrow="Feelings"
            dropDirection="down"
          />
        </p>
      </div>

      <p class="field">
        <label for="part-description">Description</label>
        <textarea
          id="part-description"
          rows="3"
          bind:value={description}
          autocomplete="off"
          {...NO_AUTOFILL}
          placeholder="How does this part show up for you?"
        ></textarea>
      </p>

      <p class="field">
        <label for="part-body">Body location</label>
        <input
          id="part-body"
          bind:value={bodyLocation}
          autocomplete="off"
          {...NO_AUTOFILL}
          placeholder="Where do you feel it? (chest, throat, stomach…)"
        />
      </p>

      <p class="field">
        <label for="part-trigger">Trigger</label>
        <textarea
          id="part-trigger"
          rows="2"
          bind:value={trigger}
          autocomplete="off"
          {...NO_AUTOFILL}
          placeholder="What sets this part off? (a situation, a memory, a tone of voice…)"
        ></textarea>
      </p>

      <p class="field">
        <label for="part-intention">Positive intention</label>
        <textarea
          id="part-intention"
          rows="2"
          bind:value={positiveIntention}
          autocomplete="off"
          {...NO_AUTOFILL}
          placeholder="What is this part trying to achieve or protect?"
        ></textarea>
      </p>

      <p class="field">
        <label for="part-fears">Fears</label>
        <textarea
          id="part-fears"
          rows="2"
          bind:value={fears}
          autocomplete="off"
          {...NO_AUTOFILL}
          placeholder="What is it afraid would happen if it stopped?"
        ></textarea>
      </p>

      <p class="field">
        <label for="part-burden">Burden</label>
        <!-- Taller than its neighbours: a burden is often several things at
             once (a belief, a feeling, a sensation), written one per line. -->
        <textarea
          id="part-burden"
          rows="4"
          bind:value={burden}
          autocomplete="off"
          {...NO_AUTOFILL}
          placeholder="What does it carry that isn't its own? A belief, a feeling, a sensation… (most often an exile's)"
        ></textarea>
      </p>

      <p class="field">
        <label for="part-origins">Origins</label>
        <textarea
          id="part-origins"
          rows="2"
          bind:value={origins}
          autocomplete="off"
          {...NO_AUTOFILL}
          placeholder="When or how did this part form?"
        ></textarea>
      </p>

      <p class="field">
        <label for="part-notes">Notes</label>
        <textarea
          id="part-notes"
          rows="2"
          bind:value={notes}
          autocomplete="off"
          {...NO_AUTOFILL}
          placeholder="Any additional notes…"
        ></textarea>
      </p>
    </div>

    <footer class="actions">
      <button type="button" class="quiet" onclick={oncancel}>Cancel</button>
      <button type="submit" class="primary">
        {part ? "Save changes" : "Add part"}
      </button>
    </footer>
  </form>
</dialog>

<style>
  /*
   * DERIVED: the original design has no modal. The surface matches the detail panel's,
   * and the controls reuse the toolbar's pill geometry so the form reads as
   * part of the same chrome rather than a browser default dropped on top.
   */
  dialog {
    width: min(38rem, calc(100vw - 2rem));
    max-height: min(44rem, calc(100vh - 4rem));
    padding: 0;
    border: 1px solid var(--rule);
    border-radius: 14px;
    background: #12141f;
    color: var(--text-primary);
  }

  dialog::backdrop {
    background: rgb(8 9 14 / 72%);
  }

  .form {
    display: flex;
    flex-direction: column;
    max-height: inherit;
    margin: 0;
  }

  .head {
    padding: 1.5rem 1.5rem 0;
  }

  .title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 28px;
    font-style: italic;
    font-weight: 500;
  }

  .body {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1.25rem 1.5rem;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: rgb(255 255 255 / 16%) transparent;
  }

  .body::-webkit-scrollbar {
    width: 8px;
  }

  .body::-webkit-scrollbar-track {
    background: transparent;
  }

  .body::-webkit-scrollbar-thumb {
    border: 2px solid #12141f;
    border-radius: 999px;
    background-color: rgb(255 255 255 / 16%);
  }

  .body::-webkit-scrollbar-thumb:hover {
    background-color: rgb(255 255 255 / 28%);
  }

  .row {
    display: flex;
    gap: 1rem;
  }

  .row .field {
    flex: 1 1 0;
    min-width: 0;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    margin: 0;
  }

  label,
  .field-label {
    color: var(--text-eyebrow);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .field-label-row {
    display: flex;
    align-items: center;
    gap: 0.375rem;
  }

  .help {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 14px;
    height: 14px;
    padding: 0;
    border: 1px solid var(--pill-border);
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    font-family: inherit;
    font-size: 10px;
    font-weight: 600;
    line-height: 1;
    text-transform: none;
    letter-spacing: normal;
    cursor: pointer;
  }

  .help[aria-expanded="true"] {
    border-color: var(--text-muted);
    color: var(--text-primary);
  }

  .tooltip {
    position: fixed;
    z-index: 10;
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    box-sizing: border-box;
    padding: 0.5rem 0.625rem;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: #0e1019;
    color: var(--text-primary);
    font-size: 12px;
    font-weight: 400;
    line-height: 1.4;
    text-transform: none;
    letter-spacing: normal;
    transform: translateY(-100%);
    box-shadow: 0 8px 24px rgb(0 0 0 / 40%);
  }

  .tooltip-steps {
    padding-top: 0.375rem;
    border-top: 1px solid var(--rule);
    color: var(--text-muted);
    font-weight: 600;
  }

  .checkbox-field {
    flex-direction: row;
  }

  .checkbox-label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--text-primary);
    font-size: 14px;
    font-weight: 400;
    letter-spacing: normal;
    text-transform: none;
    cursor: pointer;
    user-select: none;
  }

  .checkbox-label input[type="checkbox"] {
    width: 16px;
    height: 16px;
    padding: 0;
    border: 1px solid var(--pill-border);
    border-radius: 4px;
    background: #0e1019;
    accent-color: currentColor;
  }

  input,
  select,
  textarea {
    box-sizing: border-box;
    width: 100%;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--pill-border);
    border-radius: 8px;
    background: #0e1019;
    color: var(--text-primary);
    font-family: inherit;
    font-size: 14px;
    line-height: 1.45;
  }

  textarea {
    resize: vertical;
  }

  input:focus-visible,
  select:focus-visible,
  textarea:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.625rem;
    padding: 1.25rem 1.5rem;
    border-top: 1px solid var(--rule);
  }

  .actions button {
    height: 38px;
    padding: 0 1.375rem;
    border-radius: 19px;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }

  .primary {
    border: 1.3px solid var(--button-border);
    background: none;
    color: var(--text-bright);
  }

  .primary:hover {
    border-color: var(--text-muted);
    color: var(--text-primary);
  }

  .quiet {
    border: 1px solid transparent;
    background: none;
    color: var(--text-muted);
  }

  .quiet:hover {
    color: var(--text-bright);
  }

  @media (max-width: 560px) {
    .row {
      flex-direction: column;
    }
  }

  /*
   * DERIVED: the original design has no phone layout. On a portrait phone
   * (the same query as `SHEET_QUERY` in `phone.svelte.ts`) the form is a
   * bottom sheet rather than a floating card: full width, rising from the
   * bottom edge, stopping a bar's height short of the top like the expanded
   * detail sheet does. The card's side margins only showed more of a dimmed
   * page nobody is looking at while filling in a long form. The rise shares
   * that sheet's `--sheet-duration` and `--sheet-easing`.
   */
  @media (max-width: 720px) and (orientation: portrait) {
    dialog {
      width: 100%;
      max-width: none;
      max-height: calc(100vh - var(--sheet-bar-height));
      max-height: calc(100dvh - var(--sheet-bar-height));
      margin: auto 0 0;
      border-width: 1px 0 0;
      border-radius: 14px 14px 0 0;
    }

    dialog[open] {
      animation: sheet-rise var(--sheet-duration) var(--sheet-easing);
    }

    /* Keeps Cancel and Add clear of the home indicator. */
    .actions {
      padding-bottom: calc(1.25rem + env(safe-area-inset-bottom));
    }
  }

  @keyframes sheet-rise {
    from {
      transform: translateY(100%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    dialog[open] {
      animation: none;
    }
  }
</style>
