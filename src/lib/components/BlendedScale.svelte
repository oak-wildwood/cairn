<script lang="ts">
  /**
   * The 1–10 "how blended" picker: one button per point on the scale, plus
   * a way back to "not rated". Shared by the edit modal and the detail
   * panel's quick edit so the two always read as the same control.
   *
   * A row of buttons rather than a range slider: a slider has no "not rated"
   * position, and a part someone hasn't rated must not read as a 1.
   */
  import { BLENDED_MAX, BLENDED_MIN, BLENDED_STEPS } from "../layout";

  interface Props {
    value: number | null;
    onchange: (value: number | null) => void;
    /** Tints the chosen point, so it matches the part it belongs to. */
    accent?: string;
    /** Names the group for assistive technology. */
    label?: string;
  }

  const { value, onchange, accent = "var(--text-bright)", label = "How blended" }: Props =
    $props();
</script>

<div class="scale" style:--accent={accent}>
  <div class="steps" role="group" aria-label={label}>
    {#each BLENDED_STEPS as step (step)}
      <button
        type="button"
        class="step"
        class:filled={value !== null && step <= value}
        class:chosen={step === value}
        aria-pressed={step === value}
        aria-label="{step} of {BLENDED_MAX}"
        onclick={() => onchange(step === value ? null : step)}
      >
        {step}
      </button>
    {/each}
  </div>
  <div class="ends" aria-hidden="true">
    <span>{BLENDED_MIN} · Self present</span>
    <span>{BLENDED_MAX} · fully blended</span>
  </div>
  {#if value !== null}
    <button type="button" class="clear" onclick={() => onchange(null)}>
      Clear rating
    </button>
  {/if}
</div>

<style>
  .scale {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }

  .steps {
    display: grid;
    grid-template-columns: repeat(10, 1fr);
    gap: 3px;
  }

  .step {
    height: 26px;
    min-width: 0;
    padding: 0;
    border: 1px solid var(--pill-border);
    border-radius: 6px;
    background: none;
    color: var(--text-muted);
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    transition:
      background-color 120ms ease,
      color 120ms ease,
      border-color 120ms ease;
  }

  .step:hover {
    border-color: var(--text-muted);
    color: var(--text-primary);
  }

  /* Every point up to the rating fills, so the row reads as a level rather
     than a single picked number. */
  .step.filled {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 22%, transparent);
    color: var(--text-bright);
  }

  .step.chosen {
    background: var(--accent);
    color: #12141f;
  }

  .step:focus-visible,
  .clear:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .ends {
    display: flex;
    justify-content: space-between;
    color: var(--text-muted);
    font-size: 11px;
  }

  .clear {
    align-self: flex-start;
    padding: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .clear:hover {
    color: var(--text-bright);
  }
</style>
