import { describe, expect, it } from "vitest";
import {
  answeredCount,
  answeredQuestions,
  CLINICIAN_QUESTIONS,
  emptyClinicianNotes,
  firstUnansweredStep,
  readClinicianNotes,
  trimClinicianNotes,
} from "./clinicianNotes";

describe("CLINICIAN_QUESTIONS", () => {
  it("asks about every note, each exactly once", () => {
    expect(CLINICIAN_QUESTIONS.map((question) => question.key).sort()).toEqual(
      Object.keys(emptyClinicianNotes()).sort(),
    );
  });
});

describe("emptyClinicianNotes", () => {
  it("answers nothing", () => {
    expect(Object.values(emptyClinicianNotes())).toEqual(["", "", "", "", "", ""]);
  });

  it("hands out a fresh object each time", () => {
    const first = emptyClinicianNotes();
    first.needs = "changed";
    expect(emptyClinicianNotes().needs).toBe("");
  });
});

describe("answeredCount", () => {
  it("counts answers, ignoring ones that are only whitespace", () => {
    expect(answeredCount(emptyClinicianNotes())).toBe(0);
    expect(
      answeredCount({ ...emptyClinicianNotes(), needs: "rest", appearance: "  ", perceivedAge: "6" }),
    ).toBe(2);
  });
});

describe("firstUnansweredStep", () => {
  it("opens a fresh part at the first question", () => {
    expect(firstUnansweredStep(emptyClinicianNotes())).toBe(0);
  });

  it("picks up at the first gap", () => {
    const notes = { ...emptyClinicianNotes(), perceivedAge: "6", ageWhenStarted: "6", needs: "rest" };
    expect(firstUnansweredStep(notes)).toBe(2);
  });

  it("treats a whitespace answer as a gap", () => {
    expect(firstUnansweredStep({ ...emptyClinicianNotes(), perceivedAge: "  " })).toBe(0);
  });

  it("opens a finished part at the start, for review", () => {
    const notes = emptyClinicianNotes();
    for (const question of CLINICIAN_QUESTIONS) notes[question.key] = "yes";
    expect(firstUnansweredStep(notes)).toBe(0);
  });
});

describe("answeredQuestions", () => {
  it("lists only the answered ones, in question order, trimmed", () => {
    const notes = { ...emptyClinicianNotes(), appearance: " a fox ", perceivedAge: "6", needs: " " };
    expect(answeredQuestions(notes)).toEqual([
      { label: "Age it feels", answer: "6" },
      { label: "Looks like", answer: "a fox" },
    ]);
  });
});

describe("trimClinicianNotes", () => {
  it("trims every answer and keeps line breaks inside one", () => {
    const notes = { ...emptyClinicianNotes(), needs: "  rest\nquiet  ", appearance: "\n" };
    expect(trimClinicianNotes(notes)).toEqual({ ...emptyClinicianNotes(), needs: "rest\nquiet" });
  });
});

describe("readClinicianNotes", () => {
  it("reads absent notes as empty", () => {
    expect(readClinicianNotes(undefined)).toEqual(emptyClinicianNotes());
  });

  it("keeps the answers it is given and fills in the ones it isn't", () => {
    expect(readClinicianNotes({ needs: "rest" })).toEqual({ ...emptyClinicianNotes(), needs: "rest" });
  });

  it("drops keys it doesn't know", () => {
    expect(readClinicianNotes({ needs: "rest", extra: "x" })).toEqual({
      ...emptyClinicianNotes(),
      needs: "rest",
    });
  });

  it.each([
    ["null", null],
    ["a string", "notes"],
    ["an array", []],
    ["an answer that isn't text", { needs: 3 }],
  ])("rejects %s", (_what, value) => {
    expect(readClinicianNotes(value)).toBeNull();
  });
});
