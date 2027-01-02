import { expect, test } from "vitest";

import type { Level } from "$lib/routing/path-line";

import { above, folderRows, noteRows, unlisted, type Taken } from "./places";

const LEVELS: readonly Level[] = [
  {
    scope: "",
    entries: [
      { label: "projects", scope: "projects" },
      { label: "todo.md", value: "todo.md" },
      { label: "cover.png", value: "cover.png" },
    ],
  },
  {
    scope: "projects",
    entries: [
      { label: "notemap", scope: "projects/notemap" },
      { label: "shell.md", value: "projects/shell.md" },
    ],
  },
];
const SAID = { content: { text: "a thought" }, item: "one" };

function notes(typed: string, levels = LEVELS, held?: string) {
  const taken: Taken[] = [];
  const rows = noteRows({
    levels,
    typed,
    held,
    said: SAID,
    into: () => undefined,
    take: (one) => taken.push(one),
  });
  const take = (label: string) => {
    rows.find((row) => row.label === label)?.take?.();
    return taken.at(-1);
  };
  return { rows, labels: rows.map((row) => row.label), take };
}

test("at the top a new note comes after what is there, and a picture is no place", () => {
  const { labels, take } = notes("");
  expect(labels).toEqual(["projects/", "todo.md", "a-thought.md"]);
  expect(take("a-thought.md")).toEqual({
    path: "",
    word: "create",
    makes: false,
  });
});

test("in a folder the new note comes first, and rows carry their whole path", () => {
  const { labels, take } = notes("projects/");
  expect(labels).toEqual([
    "projects/a-thought.md",
    "projects/notemap/",
    "projects/shell.md",
  ]);
  expect(take("projects/a-thought.md")?.path).toBe("projects/");
  expect(take("projects/shell.md")).toEqual({
    path: "projects/shell.md",
    word: "append",
    makes: false,
  });
});

test("a typed name is a note's, whether or not it says so", () => {
  expect(notes("projects/plan").take("projects/plan.md")?.path).toBe(
    "projects/plan.md",
  );
  expect(notes("projects/plan.md").labels).toEqual(["projects/plan.md"]);
  // A date's dots are not an extension.
  expect(notes("projects/2026.12.30").labels).toEqual([
    "projects/2026.12.30.md",
  ]);
});

test("beside a note named in full stands a new one under a free name", () => {
  const { labels, take } = notes("todo.md");
  expect(labels).toEqual(["todo.md", "todo-1.md"]);
  expect(take("todo-1.md")).toMatchObject({
    path: "todo-1.md",
    word: "create",
  });
});

test("a folder that is not there is said to be made", () => {
  const { rows, take } = notes("ideas/bikes");
  expect(rows.map((row) => row.said)).toEqual(["a new note, in a new folder"]);
  expect(take("ideas/bikes.md")).toMatchObject({ makes: true });
});

test("offers no new note in a folder that has not answered", () => {
  expect(notes("projects/plan", LEVELS.slice(0, 1)).labels).toEqual([]);
});

test("out of reach, what is typed is taken with nothing foreseen", () => {
  const { take, rows } = notes("ideas/bikes", [
    { scope: "", refusal: "unreachable" },
  ]);
  expect(rows[0]?.said).toBe("as typed");
  expect(take("ideas/bikes.md")).toEqual({ path: "ideas/bikes.md" });
});

test("marks the place held", () => {
  const held = notes("projects/", LEVELS, "projects/").rows;
  expect(held.filter((row) => row.on).map((row) => row.key)).toEqual(["new"]);
});

test("a folder is taken from inside it, or made by its name", () => {
  const rows = (typed: string) =>
    folderRows({
      levels: LEVELS,
      typed,
      held: "projects",
      into: () => undefined,
      top: "the top",
      take: () => undefined,
    }).map((row) => [row.label, row.on ?? false]);
  expect(rows("")).toEqual([
    ["the top", false],
    ["projects/", false],
  ]);
  expect(rows("projects/")).toEqual([
    ["projects/", true],
    ["projects/notemap/", false],
  ]);
  expect(rows("projects/new")).toEqual([["projects/new/", false]]);
  expect(rows("projects")).toEqual([["projects/", false]]);
});

test("a folder taken says whether it is made, and not where nobody could look", () => {
  const makes = (typed: string, levels = LEVELS): boolean | undefined => {
    let made: boolean | undefined;
    folderRows({
      levels,
      typed,
      held: undefined,
      into: () => undefined,
      top: "the top",
      take: (_, makes) => (made = makes),
    })
      .find((row) => row.take !== undefined)
      ?.take?.();
    return made;
  };
  expect(makes("")).toBe(false);
  expect(makes("projects/")).toBe(false);
  expect(makes("projects/new")).toBe(true);
  expect(makes("nowhere/")).toBe(true);
  expect(makes("projects/new", [{ scope: "", refusal: "unreachable" }])).toBe(
    false,
  );
});

test("up is what is typed gone, then a folder at a time", () => {
  expect(above("a/b/c")).toBe("a/b/");
  expect(above("a/b/")).toBe("a/");
  expect(above("a/")).toBe("");
  expect(above("")).toBeUndefined();
});

test("in a folder that is there and cannot be listed, what is typed is taken as it stands", () => {
  const levels: readonly Level[] = [
    LEVELS[0]!,
    { scope: "projects", refusal: "unreachable" },
  ];
  const { labels, take } = notes("projects/new", levels);
  expect(labels).toEqual(["projects/new.md"]);
  expect(take("projects/new.md")).toEqual({ path: "projects/new.md" });
  expect(unlisted(levels, "projects/new")?.scope).toBe("projects");
  expect(unlisted(levels, "pro")).toBeUndefined();
});

test("a folder that is not there is no list that cannot be had", () => {
  const levels: readonly Level[] = [
    LEVELS[0]!,
    { scope: "nowhere", refusal: "unreachable" },
  ];
  expect(unlisted(levels, "nowhere/new")).toBeUndefined();
  expect(notes("nowhere/new", levels).take("nowhere/new.md")).toMatchObject({
    word: "create",
    makes: true,
  });
});
