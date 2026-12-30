import { search } from "@notemap/text";

import { aboutItem } from "../item/excerpt";

import { CATALOGUE, type CommandId, type Group } from "./catalogue";
import { labelOf, type Choice, type Command, type Subject } from "./command";

/** What the command palette was opened on, which does not change while it is open. */
export type Opening = {
  readonly subject?: Subject;
  /** Every subject a command had then: one a surface moved on to since is not among them. */
  readonly subjects: ReadonlySet<string>;
  /** The command it was opened to pick for. */
  readonly step?: string;
};

export type Listed = {
  /** The command and what it acts on, so the same deed on another subject is another row. */
  readonly key: string;
  readonly command: Command;
  readonly label: string;
  /** Its label with what it belongs to before it, where its heading does not say. */
  readonly said: string;
  /** What it acts on, where that is not what its heading names. */
  readonly about?: string;
};

export type ListedGroup = {
  readonly key: "subject" | "commands";
  readonly heading: string;
  readonly rows: readonly Listed[];
};

type Layers = readonly (() => readonly Command[])[];

function subjectKey(on: Subject): string {
  switch (on.kind) {
    case "capture":
      return `capture ${on.item.id}`;
    case "batch":
      return `batch ${on.items
        .map((item) => item.id)
        .sort()
        .join(" ")}`;
    default:
      return `${on.kind} ${on.id}`;
  }
}

function headingOf(on: Subject): string {
  switch (on.kind) {
    case "capture":
      return aboutItem(on.item);
    case "batch":
      return `${String(on.items.length)} selected`;
    default:
      return on.name;
  }
}

function keyOf(command: Command): string {
  return command.on === undefined
    ? command.id
    : `${command.id} ${subjectKey(command.on)}`;
}

function leftOut(command: Command): boolean {
  return (
    CATALOGUE[command.id].motion === true ||
    command.id === "back" ||
    command.id === "command-palette" ||
    ("choices" in command &&
      command.choices.length === 0 &&
      command.refusal === undefined)
  );
}

/** One command per id, the top-most layer's, that layer first. */
function live(layers: Layers): readonly Command[] {
  const found = new Map<CommandId, Command>();
  for (const get of [...layers].reverse()) {
    for (const command of get()) {
      if (!found.has(command.id)) found.set(command.id, command);
    }
  }
  return [...found.values()].filter((command) => !leftOut(command));
}

export function openingOn(layers: Layers, step?: Command): Opening {
  const subjects = live(layers).flatMap(({ on }) =>
    on === undefined ? [] : [on],
  );
  const subject = step?.on ?? subjects[0];
  return {
    subjects: new Set(subjects.map(subjectKey)),
    ...(subject === undefined ? {} : { subject }),
    ...(step === undefined ? {} : { step: keyOf(step) }),
  };
}

function refusedLast<T>(
  rows: readonly T[],
  refused: (row: T) => boolean,
): readonly T[] {
  return [
    ...rows.filter((row) => !refused(row)),
    ...rows.filter((row) => refused(row)),
  ];
}

function groupOf(command: Command): Group {
  return command.group ?? CATALOGUE[command.id].group;
}

/** What this page has of its own, then what every page has, then the places. */
function standing(row: Listed): number {
  if (groupOf(row.command) === "Go to") return 2;
  return CATALOGUE[row.command.id].everywhere === true ? 1 : 0;
}

/** What can be taken now, of what the command palette was opened on. */
export function listed(
  layers: Layers,
  { subject, subjects }: Opening,
): readonly ListedGroup[] {
  const headed = subject === undefined ? undefined : subjectKey(subject);
  const its: Listed[] = [];
  const others: Listed[] = [];

  for (const command of live(layers)) {
    const { on } = command;
    const about = on === undefined ? undefined : subjectKey(on);
    if (about !== undefined && !subjects.has(about)) continue;

    const key = keyOf(command);
    const label = labelOf(command);
    if (about !== undefined && about === headed) {
      its.push({ key, command, label, said: label });
      continue;
    }
    const group = groupOf(command);
    others.push({
      key,
      command,
      label,
      said: group === "General" ? label : `${group}: ${label}`,
      ...(on === undefined ? {} : { about: headingOf(on) }),
    });
  }

  const groups: readonly ListedGroup[] = [
    {
      key: "subject",
      heading: subject === undefined ? "" : headingOf(subject),
      rows: its,
    },
    {
      key: "commands",
      heading: "Commands",
      rows: others.sort((one, two) => standing(one) - standing(two)),
    },
  ];
  return groups
    .filter((group) => group.rows.length > 0)
    .map((group) => ({
      ...group,
      rows: refusedLast(
        group.rows,
        ({ command }) => command.refusal !== undefined,
      ),
    }));
}

/**
 * The groups that hold a match, whole, the one whose first row is the closest
 * match first. A group's refused rows are last in it however well they match,
 * so its first row is the best it can do, and a group of nothing else is last.
 */
export function narrowed(
  groups: readonly ListedGroup[],
  typing: string,
): readonly ListedGroup[] {
  if (typing.trim() === "") return groups;
  const found = search(
    groups.flatMap((group) => group.rows),
    typing,
    ({ label, said }) => [label, said],
  );
  const rank = new Map(found.map((row, at) => [row, at]));
  const first = (group: ListedGroup): number =>
    group.rows[0] === undefined ? Infinity : (rank.get(group.rows[0]) ?? 0);
  const stuck = (group: ListedGroup): number =>
    group.rows[0]?.command.refusal === undefined ? 0 : 1;

  return groups
    .map((group) => ({
      ...group,
      rows: refusedLast(
        found.filter((row) => group.rows.includes(row)),
        ({ command }) => command.refusal !== undefined,
      ),
    }))
    .filter((group) => group.rows.length > 0)
    .sort((one, two) => stuck(one) - stuck(two) || first(one) - first(two));
}

export function narrowedChoices(
  choices: readonly Choice[],
  typing: string,
): readonly Choice[] {
  return refusedLast(
    search(choices, typing, ({ label, said }) =>
      said === undefined ? [label] : [label, said],
    ),
    ({ refusal }) => refusal !== undefined,
  );
}

export function findListed(
  groups: readonly ListedGroup[],
  key: string,
): Listed | undefined {
  return groups.flatMap((group) => group.rows).find((row) => row.key === key);
}
