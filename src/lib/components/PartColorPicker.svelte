<script lang="ts">
  /**
   * Choose a part's own colour, or keep its role's. The role colour comes
   * first and is the default, so leaving this alone changes nothing; the
   * swatches are starting points, and the last option opens the browser's
   * own picker for any colour at all. That picker always reports a lowercase
   * "#rrggbb", which is exactly the shape a part's colour is saved in.
   *
   * With no colour of its own yet, the custom picker opens on the role's
   * accent. A colour input only reports a change, so whatever it opens on is
   * the one colour it can't pick; that should be a colour nobody needs to pick
   * there, and the role colour already has its own option. White, the old
   * starting point, was one people might well want.
   */
  import { PART_COLOR_SWATCHES } from "../theme";

  interface Props {
    value: string | null;
    onchange: (value: string | null) => void;
    /** The role's accent, shown on the "Role colour" option. */
    roleAccent: string;
  }

  const { value, onchange, roleAccent }: Props = $props();

  const isSwatch = $derived(
    value !== null && PART_COLOR_SWATCHES.some((swatch) => swatch.color === value),
  );
  /** A colour picked with the custom picker rather than from the swatches. */
  const custom = $derived(value !== null && !isSwatch ? value : null);
</script>

<div class="picker" role="radiogroup" aria-label="Colour">
  <label class="option role" title="Role colour">
    <input
      type="radio"
      name="part-color"
      checked={value === null}
      onchange={() => onchange(null)}
    />
    <span class="dot" style:--dot={roleAccent} aria-hidden="true"></span>
    <span class="role-label">Role colour</span>
  </label>

  {#each PART_COLOR_SWATCHES as swatch (swatch.color)}
    <label class="option" title={swatch.label}>
      <input
        type="radio"
        name="part-color"
        aria-label={swatch.label}
        checked={value === swatch.color}
        onchange={() => onchange(swatch.color)}
      />
      <span class="dot" style:--dot={swatch.color} aria-hidden="true"></span>
    </label>
  {/each}

  <label class="option custom" title="Any colour">
    <input
      type="color"
      aria-label="Any colour"
      value={custom ?? roleAccent.toLowerCase()}
      onchange={(event) => onchange(event.currentTarget.value)}
    />
    <span
      class="dot"
      class:picked={custom !== null}
      style:--dot={custom ?? "transparent"}
      aria-hidden="true"
    >
      {#if custom === null}+{/if}
    </span>
  </label>
</div>

<style>
  .picker {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .option {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
  }

  .option input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .role {
    padding: 3px 10px 3px 4px;
    border: 1px solid var(--pill-border);
    border-radius: 999px;
    margin-right: 4px;
  }

  .role-label {
    color: var(--text-muted);
    font-size: 12px;
    font-weight: 600;
  }

  .role:has(input:checked) {
    border-color: var(--text-muted);
  }

  .role:has(input:checked) .role-label {
    color: var(--text-bright);
  }

  .dot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--dot);
    box-shadow: 0 0 0 2px transparent;
    color: var(--text-muted);
    font-size: 14px;
    line-height: 1;
    transition: box-shadow 120ms ease;
  }

  .custom .dot:not(.picked) {
    border: 1px dashed var(--text-muted);
  }

  /* The chosen colour gets a ring, offset from the dot so it reads on any hue. */
  .option:not(.role):has(input:checked) .dot,
  .custom .dot.picked {
    box-shadow:
      0 0 0 2px var(--surface-raised),
      0 0 0 4px var(--text-bright);
  }

  .option:has(input:focus-visible) .dot {
    box-shadow:
      0 0 0 2px var(--surface-raised),
      0 0 0 4px var(--focus-ring);
  }
</style>
