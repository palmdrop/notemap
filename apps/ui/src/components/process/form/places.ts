import type { CandidateEntry } from "@notemap/client";

import { forecastOf, makingOf, type Said } from "$lib/routing/forecast";
import { placeable } from "$lib/routing/levels.svelte";
import {
  isFolder,
  levelAt,
  matching,
  parsePath,
  popped,
  textOf,
  withTyping,
  type Level,
} from "$lib/routing/path-line";

import type { Option } from "./walk.svelte";

/** What taking a place says of it: whether the note is there, and whether its folder is. */
export type Taken = {
  readonly path: string;
  readonly word?: "create" | "append";
  readonly makes?: boolean;
};

type Asked = {
  readonly levels: readonly Level[];
  readonly typed: string;
  readonly held: string | undefined;
  /** The place has to be spelled out: the top left blank is no answer. */
  readonly named?: boolean;
  readonly into: (folder: string) => void;
};

/** A name ends in letters after its last dot, or it is a note's name without them. */
const EXTENDED = /\.[a-z][a-z0-9]{0,9}$/i;

/** The folder the line stands in, ending in a slash, or nothing at the top. */
function folderOf(typed: string): string {
  return withTyping(parsePath(typed), "");
}

/**
 * The level that could not be listed where the line stands, the top's before any
 * other. A folder known not to be there is none: it has nothing to list.
 */
export function unlisted(
  levels: readonly Level[],
  typed: string,
): Level | undefined {
  const [top] = levels;
  if (top?.refusal !== undefined) return top;
  const at = levelAt(levels, parsePath(typed));
  const missing = makingOf(levels, folderOf(typed).replace(/\/+$/, ""));
  return at?.refusal !== undefined && (missing ?? []).length === 0
    ? at
    : undefined;
}

function found(asked: Asked): readonly CandidateEntry[] {
  const path = parsePath(asked.typed);
  return matching(levelAt(asked.levels, path)?.entries ?? [], path.typing);
}

function folderRow(entry: CandidateEntry, asked: Asked): Option {
  const path = `${folderOf(asked.typed)}${textOf(entry)}`;
  return {
    key: path,
    label: path,
    icon: "folder",
    into: () => asked.into(path),
  };
}

/**
 * Where a note can go from the folder the line stands in: the folders in it,
 * its notes to append to, and a new one. In a folder with nothing typed the
 * new note comes first; anywhere else what is there does.
 */
export function noteRows({
  said,
  take,
  ...asked
}: Asked & {
  readonly said: Said;
  readonly take: (taken: Taken) => void;
}): readonly Option[] {
  const { levels, typed, held, named: spelled } = asked;
  const folder = folderOf(typed);
  const { typing } = parsePath(typed);

  const rows = found(asked)
    .filter(placeable)
    .map((entry): Option => {
      if (isFolder(entry)) return folderRow(entry, asked);
      const path = `${folder}${entry.label}`;
      return {
        key: path,
        label: path,
        icon: "file",
        said: "append here",
        on: held === path,
        take: () => take({ path, word: "append", makes: false }),
      };
    });

  const named =
    typing === "" || EXTENDED.test(typing)
      ? `${folder}${typing}`
      : `${folder}${typing}.md`;

  if (unlisted(levels, typed) !== undefined) {
    if (spelled === true && named === "") return rows;
    return [
      ...rows,
      {
        key: "typed",
        label: typing === "" ? folder || "a new note at the top" : named,
        icon: "plus",
        said: "as typed",
        on: held === named,
        take: () => take({ path: named }),
      },
    ];
  }

  const forecast = forecastOf(levels, named, said);
  if (forecast === undefined) return rows;

  const makes = forecast.making.length > 0;
  const label = `${folder}${forecast.beside ?? forecast.leaf}`;
  const path =
    forecast.beside !== undefined || (spelled === true && named === "")
      ? label
      : named;
  const made: Option = {
    key: "new",
    label,
    icon: "plus",
    said: makes ? "a new note, in a new folder" : "a new note",
    on: held === path,
    take: () => take({ path, word: "create", makes }),
  };
  return typing === "" && folder !== "" ? [made, ...rows] : [...rows, made];
}

/** Folders to go into, and the one stood in to take. */
export function folderRows({
  top,
  take,
  ...asked
}: Asked & {
  /** What the top is called. */
  readonly top: string;
  /** `makes` is nothing where a level it is under is still to answer. */
  readonly take: (path: string, makes: boolean | undefined) => void;
}): readonly Option[] {
  const { levels, typed, held } = asked;
  const { typing } = parsePath(typed);
  const rows = found(asked)
    .filter(isFolder)
    .map((entry) => folderRow(entry, asked));

  const path = typing === "" ? typed : `${typed}/`;
  const there =
    typing === ""
      ? path !== "" || asked.named !== true
      : levels[0]?.refusal !== undefined ||
        !rows.some((row) => row.key === path);
  if (!there) return rows;
  const making = makingOf(levels, path.replace(/\/+$/, ""));
  const makes =
    levels[0]?.refusal !== undefined
      ? false
      : making === undefined
        ? undefined
        : making.length > 0;
  const here: Option = {
    key: "here",
    label: path === "" ? top : path,
    icon: typing === "" ? "folder" : "plus",
    said: typing === "" ? "into this folder" : "a new folder",
    on: held !== undefined && same(held, path),
    take: () => take(path, makes),
  };
  return typing === "" ? [here, ...rows] : [...rows, here];
}

function same(one: string, other: string): boolean {
  return one.replace(/\/+$/, "") === other.replace(/\/+$/, "");
}

/** The line one step up, or nothing where it is at the top already. */
export function above(typed: string): string | undefined {
  if (typed === "") return undefined;
  const path = parsePath(typed);
  return path.typing === "" ? popped(typed) : withTyping(path, "");
}
