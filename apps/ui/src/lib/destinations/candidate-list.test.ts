import type { CandidateEntry } from "@notemap/client";
import { describe, expect, it } from "vitest";

import {
  commonPrefix,
  completed,
  narrowed,
  readAs,
  resolved,
  takenAs,
} from "./candidate-list";

/** As an are.na channel is answered: read by its title, filed under its slug. */
const channel = (label: string, value: string): CandidateEntry => ({
  label,
  value,
});

const CHANNELS = [
  channel("Reading", "reading"),
  channel("Reading Notes", "reading-notes"),
  channel("Field Recordings", "field-recordings"),
];

describe("what taking an entry leaves in the field", () => {
  it("is the value, which need not be what is read", () => {
    expect(takenAs(channel("Field Recordings", "field-recordings"))).toBe(
      "field-recordings",
    );
  });

  /** Somewhere to look and nothing to hold: its label is all a completion has. */
  it("falls back to the label where there is nothing to take", () => {
    expect(takenAs({ label: "projects", scope: "projects" })).toBe("projects");
  });
});

/** Two names for one channel: the slug it is filed under, and the id a retitle leaves alone. */
const PINNED = { label: "Reading", value: "reading", durable: "12345" };

describe("which of an entry's names a surface takes", () => {
  it("takes the lasting one where the decision fires again", () => {
    expect(takenAs(PINNED, "durable")).toBe("12345");
  });

  it("falls back to the value where a thing has one name", () => {
    expect(takenAs(channel("Reading", "reading"), "durable")).toBe("reading");
  });

  it("takes the label where the surface types in names", () => {
    expect(takenAs(PINNED, "label")).toBe("Reading");
  });
});

describe("the name a person reads for what a field holds", () => {
  it("is the label of the entry that value names", () => {
    expect(readAs([PINNED], "12345", "durable")).toBe("Reading");
  });

  /** An answer is one page of what a destination holds; a group channel is not in it. */
  it("is what is there where no entry answers for it", () => {
    expect(readAs([PINNED], "67890", "durable")).toBe("67890");
  });
});

describe("narrowing a list as it is typed into", () => {
  it("keeps what the title begins with, whatever the case", () => {
    expect(narrowed(CHANNELS, "read").map((each) => each.label)).toEqual([
      "Reading",
      "Reading Notes",
    ]);
  });

  /**
   * The value too, and this is the point: `⇥` resolves a title to a slug, and
   * matching the label alone would empty the list the moment it did.
   */
  it("keeps what the value begins with, so a completed slug still matches", () => {
    expect(narrowed(CHANNELS, "reading-not").map((each) => each.label)).toEqual(
      ["Reading Notes"],
    );
  });

  it("keeps everything where nothing has been typed", () => {
    expect(narrowed(CHANNELS, "")).toHaveLength(3);
  });

  it("finds a title by a word in the middle of it, after what begins with it", () => {
    expect(narrowed(CHANNELS, "notes").map((each) => each.label)).toEqual([
      "Reading Notes",
    ]);
    expect(narrowed(CHANNELS, "ing").map((each) => each.label)).toEqual([
      "Reading",
      "Reading Notes",
      "Field Recordings",
    ]);
  });
});

describe("what completing leaves", () => {
  /** The value, so what the field is sent with is what a person sees. */
  it("resolves a title typed to the slug the field holds", () => {
    expect(completed(CHANNELS, "Field")).toBe("field-recordings");
  });

  it("goes as far as several agree, and no further", () => {
    expect(completed(CHANNELS, "readi")).toBe("reading");
  });

  it("completes from what begins with the line, not from what holds it", () => {
    expect(narrowed(CHANNELS, "re")).toHaveLength(3);
    expect(completed(CHANNELS, "re")).toBe("reading");
  });

  it("completes the one title that begins with the line among others that only hold its letters", () => {
    const channels = [
      { label: "Fieldwork", value: "notes-7" },
      { label: "Far Island", value: "far-island-3" },
    ];
    expect(narrowed(channels, "Fi")).toHaveLength(2);
    expect(completed(channels, "Fi")).toBe("notes-7");
  });

  it("completes a lone middle match outright", () => {
    expect(completed(CHANNELS, "cordings")).toBe("field-recordings");
  });

  it("does nothing where they agree on no more than was typed", () => {
    expect(completed(CHANNELS, "reading")).toBeUndefined();
  });

  it("does nothing where nothing matches", () => {
    expect(completed(CHANNELS, "zzz")).toBeUndefined();
  });

  it("does nothing where the one match is already written", () => {
    expect(completed(CHANNELS, "field-recordings")).toBeUndefined();
  });

  /**
   * Two titles that share a head whose slugs do not: replacing what was typed
   * with something that does not continue it takes words out of a person's
   * mouth.
   */
  it("leaves a shared head that does not continue what was typed", () => {
    const odd = [channel("Sea Green", "aaa"), channel("Sea Blue", "aab")];

    expect(completed(odd, "Sea")).toBeUndefined();
  });

  it("completes a head typed with a space to the name as it is spelled", () => {
    expect(completed([channel("to-watch", "to-watch")], "to w")).toBe(
      "to-watch",
    );
    const both = [
      channel("to-watch", "to-watch"),
      channel("to-wash", "to-wash"),
    ];
    expect(completed(both, "To w")).toBe("to-wa");
  });

  it("completes as far as several agree past a separator that was not typed", () => {
    const both = [channel("and-so", "and-so"), channel("and so", "and so")];
    expect(completed(both, "andso")).toBe("and-so");
    const longer = [
      channel("and-sour", "and-sour"),
      channel("and-sox", "and-sox"),
    ];
    expect(completed(longer, "andso")).toBe("and-so");
  });

  it("leaves a separator typed at the end where what follows it is not one", () => {
    const both = [channel("toxic", "toxic"), channel("toxin", "toxin")];
    expect(completed(both, "to ")).toBeUndefined();
  });
});

describe("the longest head a set agrees on", () => {
  it("ignores case in the comparison and keeps the first one's spelling", () => {
    expect(commonPrefix(["Reading", "reading-notes"])).toBe("Reading");
  });

  it("reads a space, a dash and an underscore alike, and accents aside", () => {
    expect(commonPrefix(["to-watch", "to watching"])).toBe("to-watch");
    expect(commonPrefix(["re_route", "re-routed"])).toBe("re_route");
    expect(commonPrefix(["Café", "cafe au lait"])).toBe("Café");
  });

  it("goes no further than the shortest, whatever order they come in", () => {
    expect(commonPrefix(["re-route", "re"])).toBe("re");
    expect(commonPrefix(["re", "re-route"])).toBe("re");
  });

  it("is empty where they agree on nothing", () => {
    expect(commonPrefix(["a", "b"])).toBe("");
  });
});

describe("what a typed line means", () => {
  it("resolves a title named exactly to the value it stands for", () => {
    expect(resolved(CHANNELS, "Reading Notes")).toBe("reading-notes");
  });

  it("ignores case and surrounding space", () => {
    expect(resolved(CHANNELS, "  field recordings ")).toBe("field-recordings");
  });

  /**
   * Enough of a title that only one answer still matches, which is what `⇥`
   * takes. Safe here and not on a keystroke: the line is done being typed.
   */
  it("resolves enough of a title that only one still matches, on a field offering only what is there", () => {
    expect(resolved(CHANNELS, "Field", "value", true)).toBe("field-recordings");
    expect(resolved(CHANNELS, "reading-not", "value", true)).toBe(
      "reading-notes",
    );
  });

  it("leaves a prefix that several still match alone", () => {
    expect(resolved(CHANNELS, "Read", "value", true)).toBeUndefined();
  });

  /** `Note` is a heading of its own, and the delivery writes it where it is missing. */
  it("leaves the head of a title alone on a field that may hold something new", () => {
    const headings = [channel("## Notes", "Notes"), channel("## Next", "Next")];

    expect(resolved(headings, "Note")).toBeUndefined();
    expect(resolved(headings, "Ne")).toBeUndefined();
  });

  /** The delivery finds a heading without case, so the field keeps what was typed. */
  it("leaves a value typed in another case as typed", () => {
    const headings = [channel("## Next", "Next")];

    expect(resolved(headings, "next")).toBeUndefined();
  });

  /** A slug for a channel the page did not list can fall inside a title it did. */
  it("leaves a line that only the middle of a title holds alone", () => {
    expect(narrowed(CHANNELS, "notes")).toHaveLength(1);
    expect(resolved(CHANNELS, "notes")).toBeUndefined();
  });

  it("leaves a value the field already holds alone", () => {
    expect(resolved(CHANNELS, "reading")).toBeUndefined();
  });

  /** One page of an answer, so not being in it is not being wrong. */
  it("leaves anything it does not recognise exactly as written", () => {
    expect(resolved(CHANNELS, "12345")).toBeUndefined();
    expect(resolved(CHANNELS, "a-channel-not-listed")).toBeUndefined();
  });

  it("resolves nothing where two entries share the title", () => {
    const twins = [channel("Notes", "a-notes"), channel("Notes", "b-notes")];

    expect(resolved(twins, "Notes")).toBeUndefined();
  });
});
