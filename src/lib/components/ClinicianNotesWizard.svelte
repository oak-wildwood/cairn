<script lang="ts">
  /**
   * "Get to know this part": the clinician-notes questions one at a time,
   * as a friendlier way in than six more boxes on the edit form. Answers are
   * held here and written back only on Save, so closing the dialog leaves
   * the part as it was.
   */
  import { untrack } from "svelte";
  import { CLINICIAN_QUESTIONS, firstUnansweredStep } from "../clinicianNotes";
  import type { ClinicianNotes, Part } from "../types";

  interface Props {
    part: Part;
    onsave: (notes: ClinicianNotes) => void;
    oncancel: () => void;
  }

  const { part, onsave, oncancel }: Props = $props();

  /** A snapshot, as in `PartModal`. `App.svelte` keys this dialog. */
  const initial = untrack(() => part.clinicianNotes);

  let answers = $state<ClinicianNotes>({ ...initial });
  let step = $state(firstUnansweredStep(initial));

  const question = $derived(CLINICIAN_QUESTIONS[step]);
  const isFirst = $derived(step === 0);
  const isLast = $derived(step === CLINICIAN_QUESTIONS.length - 1);

  let dialog = $state<HTMLDialogElement | null>(null);
  let field = $state<HTMLTextAreaElement | null>(null);

  $effect(() => {
    dialog?.showModal();
  });

  /** Each new question takes the caret, so typing can start straight away. */
  $effect(() => {
    void step;
    field?.focus();
  });

  function next(): void {
    if (isLast) onsave(answers);
    else step += 1;
  }

  function back(): void {
    if (!isFirst) step -= 1;
  }

  function handleSubmit(event: SubmitEvent): void {
    event.preventDefault();
    next();
  }

  /** Cmd/Ctrl+Enter moves on, since plain Enter is a new line. */
  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      next();
    }
  }
</script>

<dialog bind:this={dialog} onclose={oncancel} aria-label="Get to know {part.name}">
  <form method="dialog" class="form" onsubmit={handleSubmit}>
    <header class="head">
      <p class="eyebrow">Get to know {part.name}</p>
      <button type="button" class="close" aria-label="Close without saving" onclick={oncancel}>
        &times;
      </button>
    </header>

    <ol class="progress" aria-label="Question {step + 1} of {CLINICIAN_QUESTIONS.length}">
      {#each CLINICIAN_QUESTIONS as item, index (item.key)}
        <li>
          <button
            type="button"
            class="dot"
            class:current={index === step}
            class:answered={answers[item.key].trim() !== ""}
            aria-label="Question {index + 1}: {item.prompt}"
            aria-current={index === step ? "step" : undefined}
            onclick={() => (step = index)}
          ></button>
        </li>
      {/each}
    </ol>

    <label class="prompt" for="clinician-answer">{question.prompt}</label>
    <p class="hint">{question.hint}</p>
    <textarea
      bind:this={field}
      id="clinician-answer"
      class="answer"
      rows="4"
      bind:value={answers[question.key]}
      onkeydown={handleKeydown}
      autocomplete="off"
      data-1p-ignore
      data-lpignore="true"
      placeholder="Write as much or as little as you like, or skip it for now."
    ></textarea>

    <div class="actions">
      <button class="button quiet" type="button" onclick={back} disabled={isFirst}>
        Back
      </button>
      <span class="spacer"></span>
      {#if !isLast}
        <button class="button quiet" type="button" onclick={() => onsave(answers)}>
          Save and stop here
        </button>
      {/if}
      <button class="button primary" type="submit">
        {isLast ? "Save" : answers[question.key].trim() === "" ? "Skip" : "Next"}
      </button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(32rem, calc(100vw - 2rem));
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

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .eyebrow {
    margin: 0;
    color: var(--text-eyebrow);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 1.4px;
    text-transform: uppercase;
  }

  .close {
    width: 28px;
    height: 28px;
    border: 1px solid var(--pill-border);
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
  }

  .close:hover {
    color: var(--text-bright);
  }

  .progress {
    display: flex;
    gap: 0.5rem;
    margin: 1rem 0 1.25rem;
    padding: 0;
    list-style: none;
  }

  .dot {
    display: block;
    width: 10px;
    height: 10px;
    padding: 0;
    border: 1.3px solid var(--text-muted);
    border-radius: 50%;
    background: none;
    cursor: pointer;
  }

  .dot.answered {
    border-color: var(--text-primary);
    background: var(--text-primary);
  }

  .dot.current {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .prompt {
    color: var(--text-bright);
    font-family: var(--font-display);
    font-size: 24px;
    font-style: italic;
    font-weight: 500;
    line-height: 1.25;
  }

  .hint {
    margin: 0.5rem 0 1rem;
    color: var(--text-muted);
    font-size: var(--body-text-size);
    line-height: var(--body-text-line-height);
  }

  .answer {
    padding: 0.625rem 0.75rem;
    border: 1px solid var(--pill-border);
    border-radius: 8px;
    background: rgb(255 255 255 / 3%);
    color: var(--text-primary);
    font-family: inherit;
    font-size: 14px;
    line-height: 1.5;
    resize: vertical;
  }

  .answer:focus-visible,
  .button:focus-visible,
  .close:focus-visible,
  .dot:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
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
  }

  .button:hover:not(:disabled) {
    color: var(--text-primary);
    border-color: var(--text-muted);
  }

  .button.quiet {
    padding: 0 0.75rem;
    border-color: transparent;
  }

  .button.primary {
    color: var(--text-bright);
  }

  .button:disabled {
    opacity: 0.4;
    cursor: default;
  }
</style>
