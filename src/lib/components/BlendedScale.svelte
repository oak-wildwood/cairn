<script lang="ts">
  /**
   * The 1–10 "how blended" slider, shared by the edit modal and the detail
   * panel's quick edit so the two always read as the same control.
   *
   * A native range input, restyled, so keyboard, touch and screen readers
   * work as they do everywhere else. A range always holds *some* value, and
   * a part nobody has rated must not read as a 1, so "not rated" is drawn
   * separately: no thumb, an empty track, and "Not rated" in the readout and
   * in `aria-valuetext`. From there, the first click, tap or key press sets
   * a rating, and Clear (or Delete) goes back.
   *
   * The rating is handed on at every stop the thumb passes, not only when
   * it's let go, so the readout and the part on the map change together while
   * dragging. Each stop is one small change; the map's autosave already waits
   * for things to settle before it writes.
   */
  import { BLENDED_MAX, BLENDED_MIN, BLENDED_STEPS } from "../layout";

  interface Props {
    value: number | null;
    onchange: (value: number | null) => void;
    /** Tints the track, so it matches the part it belongs to. */
    accent?: string;
    /** Names the slider for assistive technology. */
    label?: string;
  }

  const { value, onchange, accent = "var(--text-bright)", label = "How blended" }: Props =
    $props();

  /** What the thumb shows: the rating, or where a drag has moved it to. */
  let draft = $derived(value);

  const rated = $derived(draft !== null);
  /** Where an unrated slider rests. It is hidden, so any stop would do. */
  const position = $derived(draft ?? BLENDED_MIN);
  const fill = $derived(
    draft === null ? 0 : ((draft - BLENDED_MIN) / (BLENDED_MAX - BLENDED_MIN)) * 100,
  );
  const valueText = $derived(draft === null ? "Not rated" : `${draft} of ${BLENDED_MAX}`);

  function commit(next: number | null): void {
    draft = next;
    if (next !== value) onchange(next);
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      commit(null);
      return;
    }
    // From "not rated", the first key press rates rather than stepping: an
    // arrow from the hidden resting stop would otherwise land on 2.
    if (value === null) {
      const start: Record<string, number> = {
        ArrowRight: BLENDED_MIN,
        ArrowUp: BLENDED_MIN,
        ArrowLeft: BLENDED_MIN,
        ArrowDown: BLENDED_MIN,
        Home: BLENDED_MIN,
        PageDown: BLENDED_MIN,
        End: BLENDED_MAX,
        PageUp: BLENDED_MAX,
      };
      if (event.key in start) {
        event.preventDefault();
        commit(start[event.key]);
      }
    }
  }

  /**
   * A click on the stop the input already rests on changes nothing, so the
   * browser fires neither `input` nor `change`. While unrated, that stop is
   * hidden, and clicking it must still rate the part.
   */
  function handlePointerUp(event: PointerEvent): void {
    if (value === null) commit(Number((event.currentTarget as HTMLInputElement).value));
  }
</script>

<div class="scale" style:--accent={accent} style:--fill="{fill}%">
  <div class="head">
    <span class="readout" class:unrated={!rated} aria-hidden="true">
      {#if draft === null}
        Not rated
      {:else}
        <strong>{draft}</strong> / {BLENDED_MAX}
      {/if}
    </span>
    {#if value !== null}
      <button type="button" class="clear" onclick={() => commit(null)}>Clear rating</button>
    {/if}
  </div>
  <input
    type="range"
    class="slider"
    class:unrated={!rated}
    min={BLENDED_MIN}
    max={BLENDED_MAX}
    step="1"
    value={position}
    aria-label={label}
    aria-valuetext={valueText}
    oninput={(event) => commit(Number(event.currentTarget.value))}
    onchange={(event) => commit(Number(event.currentTarget.value))}
    onpointerup={handlePointerUp}
    onkeydown={handleKeydown}
  />
  <div class="ticks" aria-hidden="true">
    {#each BLENDED_STEPS as step (step)}
      <span class="tick" class:reached={draft !== null && step <= draft}>{step}</span>
    {/each}
  </div>
  <div class="ends" aria-hidden="true">
    <span>Self present</span>
    <span>fully blended</span>
  </div>
</div>

<style>
  .scale {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    /* The thumb's diameter, shared by the track's inset and the ticks, so
       tick N sits exactly under the thumb at stop N. */
    --thumb: 18px;
  }

  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    min-height: 1.4rem;
  }

  .readout {
    color: var(--text-muted);
    font-size: 12.5px;
  }

  .readout strong {
    color: var(--text-bright);
    font-size: 17px;
    font-weight: 700;
  }

  .readout.unrated {
    font-style: italic;
  }

  .slider {
    width: 100%;
    height: 28px;
    margin: 0;
    background: none;
    cursor: pointer;
    appearance: none;
    -webkit-appearance: none;
  }

  /* Track: filled in the part's colour up to the thumb. The fill runs from
     the first thumb centre to the last, not edge to edge, so it ends under
     the thumb rather than beside it. */
  .slider::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(
      to right,
      var(--accent) 0,
      var(--accent) calc(var(--thumb) / 2 + (100% - var(--thumb)) * var(--fill) / 100%),
      var(--pill-border) calc(var(--thumb) / 2 + (100% - var(--thumb)) * var(--fill) / 100%)
    );
  }

  .slider::-moz-range-track {
    height: 6px;
    border-radius: 3px;
    background: var(--pill-border);
  }

  .slider::-moz-range-progress {
    height: 6px;
    border-radius: 3px;
    background: var(--accent);
  }

  .slider::-webkit-slider-thumb {
    width: var(--thumb);
    height: var(--thumb);
    margin-top: calc((6px - var(--thumb)) / 2);
    border: 2px solid #12141f;
    border-radius: 50%;
    background: var(--accent);
    -webkit-appearance: none;
    appearance: none;
  }

  .slider::-moz-range-thumb {
    width: var(--thumb);
    height: var(--thumb);
    border: 2px solid #12141f;
    border-radius: 50%;
    background: var(--accent);
  }

  /* Unrated: no thumb and no fill, so nothing on the track looks like a 1. */
  .slider.unrated::-webkit-slider-runnable-track {
    background: var(--pill-border);
  }

  .slider.unrated::-webkit-slider-thumb {
    opacity: 0;
  }

  .slider.unrated::-moz-range-thumb {
    opacity: 0;
  }

  .slider.unrated::-moz-range-progress {
    background: none;
  }

  .slider:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .ticks {
    display: flex;
    justify-content: space-between;
    padding: 0 calc(var(--thumb) / 2);
  }

  .tick {
    width: 0;
    display: flex;
    justify-content: center;
    color: var(--text-muted);
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
    opacity: 0.6;
  }

  .tick.reached {
    color: var(--text-bright);
    opacity: 1;
  }

  .ends {
    display: flex;
    justify-content: space-between;
    color: var(--text-muted);
    font-size: 11px;
  }

  .clear {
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

  .clear:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
