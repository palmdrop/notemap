import { describe, expect, it } from "vitest";

import { fold, holds, stringsIn, termsOf, foldedLetters } from "./fold";

describe("fold", () => {
  it("ignores case and accents", () => {
    expect(fold("Café ÖLAND")).toBe("cafe oland");
    expect(fold("Café")).toBe(fold("Café"));
  });

  it("makes every run of whitespace one space, and trims it", () => {
    expect(fold("  a\n\tbike   rack ")).toBe("a bike rack");
  });

  it("reads a dash and an underscore as a space", () => {
    expect(fold("to-watch")).toBe("to watch");
    expect(fold("re_route")).toBe("re route");
    expect(fold("to-watch")).toBe(fold("To Watch"));
  });

  it("makes a run of mixed separators one space", () => {
    expect(fold("a - _\tb__c--d")).toBe("a b c d");
  });

  it("drops a separator at either end", () => {
    expect(fold("-to-watch_")).toBe("to watch");
    expect(fold(" _- ")).toBe("");
  });

  it("keeps a slash and a dot", () => {
    expect(fold("notes/to-read.md")).toBe("notes/to read.md");
  });

  it("is `foldedLetters`, which leaves whitespace and separators as they were", () => {
    expect(foldedLetters(" Café\n\tÖLAND ")).toBe(" cafe\n\toland ");
    expect(foldedLetters("To-Watch_")).toBe("to-watch_");
  });

  it("leaves a letter that lower-casing decomposes whole", () => {
    expect(fold("İstanbul")).toBe("istanbul");
  });

  it("makes a final sigma medial, wherever lower-casing or the writer put one", () => {
    expect(fold("ΟΔΟΣ")).toBe("οδοσ");
    expect(fold("οδος")).toBe("οδοσ");
    expect(holds(fold("ΟΔΟΣ"), termsOf("οδοσ"))).toBe(true);
    expect(holds(fold("οδοσημα"), termsOf("οδος"))).toBe(true);
  });

  it("keeps every script, and the marks that make a different syllable", () => {
    expect(fold("が")).not.toBe(fold("か"));
    expect(fold("हिन्दी")).toBe("हिन्दी");
    expect(fold("東京で自転車を買った")).toBe("東京で自転車を買った");
    expect(fold("Привет")).toBe("привет");
  });
});

describe("terms", () => {
  it("are the folded words, once each", () => {
    expect(termsOf("Bike  rack bike")).toEqual(["bike", "rack"]);
  });

  it("are none for words that are only space", () => {
    expect(termsOf("  \n ")).toEqual([]);
    expect(termsOf(" - _ ")).toEqual([]);
  });

  it("split where a dash or an underscore is", () => {
    expect(termsOf("re-route to_watch")).toEqual([
      "re",
      "route",
      "to",
      "watch",
    ]);
  });
});

describe("holds", () => {
  const folded = fold("A sweeper for the hallway, from Lena's café");

  it("finds each term anywhere, inside words too", () => {
    expect(holds(folded, termsOf("weep"))).toBe(true);
    expect(holds(folded, termsOf("CAFE hall"))).toBe(true);
  });

  it("wants every term", () => {
    expect(holds(folded, termsOf("cafe kitchen"))).toBe(false);
  });

  it("holds for no terms at all", () => {
    expect(holds(folded, [])).toBe(true);
  });

  it("finds words in a script written without spaces", () => {
    expect(holds(fold("東京で自転車を買った"), termsOf("自転車"))).toBe(true);
  });

  it("finds a dashed name for spaced words, and spaced words for a dashed name", () => {
    expect(holds(fold("Things to-watch"), termsOf("to watch"))).toBe(true);
    expect(holds(fold("Things to watch"), termsOf("to-watch"))).toBe(true);
  });
});

describe("strings in a value", () => {
  it("are every string, at any depth, in order", () => {
    expect(
      stringsIn({ text: "a", nested: [{ b: "b" }, 3, null, "c"], flag: true }),
    ).toEqual(["a", "b", "c"]);
  });
});
