import { describe, expect, it } from "vitest";

import {
  CATALOGUE,
  COMMAND_IDS as ids,
  nameOf,
  RENAMED,
  type CommandId,
} from "./catalogue";
import { RELEASED } from "./released";

/** The shell's own source. */
const shell = Object.entries(
  import.meta.glob<string>("/src/**/*.{ts,svelte}", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
).filter(
  ([path]) =>
    !/\.test\.ts$|\.fixture\.svelte$|\/(catalogue|released)\.ts$/.test(path),
);

/** What publishes a command, or builds what is published. */
const sources = shell.filter(
  ([path, text]) =>
    /\bpublish\(/.test(text) || path.startsWith("/src/lib/command/"),
);

describe("the catalogue", () => {
  it("shares a default key between three pairs of commands and no others", () => {
    const byChord: Record<string, CommandId[]> = {};
    for (const id of ids) {
      const { chord } = CATALOGUE[id];
      if (chord !== undefined) (byChord[chord] ??= []).push(id);
    }

    expect(Object.values(byChord).filter((held) => held.length > 1)).toEqual([
      ["edit", "write"],
      ["follow", "step-in"],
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
    expect(CATALOGUE.back.chord).toBe("escape");
    expect(CATALOGUE.commit.chord).toBe("mod+enter");
  });

  it("is the one place a key is spelled: no tooltip carries one of its own", () => {
    const spelled = /title=("[^"]*\([^)]*\)"|\{[^}]*"[^"]*\([^)]{1,12}\)")/;
    expect(
      shell.filter(([, text]) => spelled.test(text)).map(([path]) => path),
    ).toEqual([]);
  });

  it("says each command by a name no other has", () => {
    expect(new Set(ids.map(nameOf)).size).toBe(ids.length);
    expect(nameOf("copy")).toBe("Copy");
    expect(nameOf("copy-refused")).toBe("Refused capture: Copy");
    expect(nameOf("nothing-is-called-this")).toBe("nothing-is-called-this");
    expect(nameOf("constructor")).toBe("constructor");
  });

  it("still knows every id ever released, or what it was renamed to", () => {
    const lost = RELEASED.filter(
      (id) => !Object.hasOwn(CATALOGUE, id) && !Object.hasOwn(RENAMED, id),
    );
    expect(lost).toEqual([]);
  });

  it("has every id it holds written down as released", () => {
    expect(ids.filter((id) => !RELEASED.includes(id))).toEqual([]);
  });

  it("renames only ids it no longer holds, to ones it does", () => {
    for (const [was, is] of Object.entries(RENAMED)) {
      expect(ids).not.toContain(was);
      expect(ids).toContain(is);
    }
  });
});
