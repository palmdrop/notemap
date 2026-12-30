import { describe, expect, it } from "vitest";

import { CATALOGUE, chordFor, type CommandId } from "./catalogue";

const ids = Object.keys(CATALOGUE) as CommandId[];

/** The shell's own source. */
const shell = Object.entries(
  import.meta.glob<string>("/src/**/*.{ts,svelte}", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
).filter(
  ([path]) => !/\.test\.ts$|\.fixture\.svelte$|\/catalogue\.ts$/.test(path),
);

/** What publishes a command, or builds what is published. */
const sources = shell.filter(
  ([path, text]) =>
    /\bpublish\(/.test(text) || path.startsWith("/src/lib/command/"),
);

describe("the catalogue", () => {
  it("shares a default key between two pairs of commands and no others", () => {
    const byChord: Record<string, CommandId[]> = {};
    for (const id of ids) {
      const chord = chordFor(id);
      if (chord !== undefined) (byChord[chord] ??= []).push(id);
    }

    expect(Object.values(byChord).filter((held) => held.length > 1)).toEqual([
      ["edit", "write"],
      ["open", "history"],
    ]);
  });

  it.each(ids)("holds %s because something in the shell publishes it", (id) => {
    const published = new RegExp(`\\bid: [^,\\n]*"${id}"`);
    expect(
      sources.filter(([, text]) => published.test(text)).map(([path]) => path),
    ).not.toEqual([]);
  });

  it("keeps the two commands every surface shares to the keys they have", () => {
    expect(ids.filter((id) => CATALOGUE[id].fixed)).toEqual(["back", "commit"]);
    expect(chordFor("back")).toBe("escape");
    expect(chordFor("commit")).toBe("mod+enter");
  });

  it("is the one place a key is spelled: no tooltip carries one of its own", () => {
    const spelled = /title=("[^"]*\([^)]*\)"|\{[^}]*"[^"]*\([^)]{1,12}\)")/;
    expect(
      shell.filter(([, text]) => spelled.test(text)).map(([path]) => path),
    ).toEqual([]);
  });

  it("refuses an id it does not hold", () => {
    // @ts-expect-error: not a command
    expect(() => chordFor("nothing-is-called-this")).toThrow();
  });
});
