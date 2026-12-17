import type { ClinicianNotes } from "./types";

/**
 * The "get to know this part" questions, and the small amount of logic the
 * step-by-step wizard needs. Kept out of the component so it can be tested
 * without one.
 *
 * These are the questions a practitioner tends to ask a part that the
 * worksheet fields (`Part.description`, `fears`, …) don't already cover.
 * Each answer is free text and every one is optional: "doesn't know yet" is
 * a real answer for a part that has only just been noticed.
 */

export type ClinicianNoteKey = keyof ClinicianNotes;

export interface ClinicianQuestion {
  readonly key: ClinicianNoteKey;
  /** Asked in the wizard, addressed to the person about their part. */
  readonly prompt: string;
  /** A gentle example under the prompt, so a blank box isn't a wall. */
  readonly hint: string;
  /** The short form used as a heading in the detail panel. */
  readonly label: string;
}

/**
 * The question copy is content, not logic: a test could only kill a mutant
 * that blanks one by asserting the string equals itself. So each prompt,
 * hint and label line that no test reaches is fenced individually, as
 * `tour.ts` fences its copy. The keys, and the copy a test does read back
 * (a progress dot's name, a panel heading), stay mutated.
 */
export const CLINICIAN_QUESTIONS: readonly ClinicianQuestion[] = [
  {
    key: "perceivedAge",
    // Stryker disable next-line StringLiteral: copy, see above.
    prompt: "How old does this part think it is?",
    // Stryker disable next-line StringLiteral: copy, see above.
    hint: "Parts often feel much younger than you are. A guess is fine.",
    label: "Age it feels",
  },
  {
    key: "ageWhenStarted",
    // Stryker disable next-line StringLiteral: copy, see above.
    prompt: "How old were you when it took on this job?",
    // Stryker disable next-line StringLiteral: copy, see above.
    hint: "When did it first start doing what it does?",
    // Stryker disable next-line StringLiteral: copy, see above.
    label: "Took on the job at",
  },
  {
    key: "towardSelf",
    // Stryker disable next-line StringLiteral: copy, see above.
    prompt: "How does it feel toward you?",
    // Stryker disable next-line StringLiteral: copy, see above.
    hint: "Does it know you're here? Does it trust you, or keep its distance?",
    // Stryker disable next-line StringLiteral: copy, see above.
    label: "Feels toward you",
  },
  {
    key: "ratherDo",
    prompt: "If it didn't have to do this job, what would it rather do?",
    // Stryker disable next-line StringLiteral: copy, see above.
    hint: "Rest, play, create, something else entirely…",
    // Stryker disable next-line StringLiteral: copy, see above.
    label: "Would rather",
  },
  {
    key: "needs",
    // Stryker disable next-line StringLiteral: copy, see above.
    prompt: "What does it need from you?",
    // Stryker disable next-line StringLiteral: copy, see above.
    hint: "Reassurance, permission, to be seen, to know it isn't alone…",
    label: "Needs",
  },
  {
    key: "appearance",
    // Stryker disable next-line StringLiteral: copy, see above.
    prompt: "What does it look like?",
    // Stryker disable next-line StringLiteral: copy, see above.
    hint: "An image, a colour, a shape, a person, an animal. Whatever comes.",
    label: "Looks like",
  },
];

/** A part with nothing recorded yet. */
export function emptyClinicianNotes(): ClinicianNotes {
  return {
    perceivedAge: "",
    ageWhenStarted: "",
    towardSelf: "",
    ratherDo: "",
    needs: "",
    appearance: "",
  };
}

function isAnswered(answer: string): boolean {
  return answer.trim() !== "";
}

/** How many questions have an answer. */
export function answeredCount(notes: ClinicianNotes): number {
  return CLINICIAN_QUESTIONS.filter((question) => isAnswered(notes[question.key])).length;
}

/**
 * Where the wizard opens: the first question without an answer, so coming
 * back to a half-finished part picks up where it left off. A part with every
 * question answered opens at the start, for reviewing.
 */
export function firstUnansweredStep(notes: ClinicianNotes): number {
  const index = CLINICIAN_QUESTIONS.findIndex((question) => !isAnswered(notes[question.key]));
  return index === -1 ? 0 : index;
}

/** The answered questions, in order, for the detail panel. */
export function answeredQuestions(
  notes: ClinicianNotes,
): { label: string; answer: string }[] {
  return CLINICIAN_QUESTIONS.filter((question) => isAnswered(notes[question.key])).map(
    (question) => ({ label: question.label, answer: notes[question.key].trim() }),
  );
}

/** Trim every answer, as the rest of the part's fields are trimmed on save. */
export function trimClinicianNotes(notes: ClinicianNotes): ClinicianNotes {
  const trimmed = emptyClinicianNotes();
  for (const question of CLINICIAN_QUESTIONS) {
    trimmed[question.key] = notes[question.key].trim();
  }
  return trimmed;
}

/**
 * Read stored notes, or null when they are corrupt. Absent (a part saved
 * before this existed) reads as empty, and so does any single answer that is
 * missing; an answer that is present but not text makes the whole blob
 * unusable, the same rule `persistence.ts` applies to every other field.
 * Unknown keys are dropped rather than carried forward.
 */
export function readClinicianNotes(value: unknown): ClinicianNotes | null {
  if (value === undefined) return emptyClinicianNotes();
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const stored = value as Record<string, unknown>;
  const notes = emptyClinicianNotes();
  for (const question of CLINICIAN_QUESTIONS) {
    const answer = stored[question.key];
    if (answer === undefined) continue;
    if (typeof answer !== "string") return null;
    notes[question.key] = answer;
  }
  return notes;
}
