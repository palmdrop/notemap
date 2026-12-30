/** The heading a command stands under in a list of them all. */
export type Group =
  | "Capture"
  | "List"
  | "Capture box"
  | "Routing record"
  | "Settings"
  | "General";

export type Entry = {
  /** What it is called, where the surface publishing it gives no label of its own. */
  readonly name: string;
  readonly group: Group;
  /** The key it answers to unless a person chose another. */
  readonly chord?: string;
  /** Moves through a surface, or marks what is on it, rather than doing a deed. */
  readonly motion?: true;
  /** Its key is never another. */
  readonly fixed?: true;
};

const entries = <Id extends string>(
  table: Record<Id, Entry>,
): Readonly<Record<Id, Entry>> => table;

/** Every command there is. What one does is its surface's to say, as it publishes it. */
export const CATALOGUE = entries({
  process: { name: "Route", group: "Capture", chord: "r" },
  manual: { name: "Manual", group: "Capture", chord: "m" },
  discard: { name: "Discard", group: "Capture", chord: "D" },
  undiscard: { name: "Undiscard", group: "Capture", chord: "u" },
  tag: { name: "Tag", group: "Capture", chord: "t" },
  edit: { name: "Edit", group: "Capture", chord: "e" },
  copy: { name: "Copy", group: "Capture", chord: "c" },
  follow: { name: "Follow link", group: "Capture", chord: "l" },
  open: { name: "Open", group: "Capture", chord: "o" },
  history: { name: "History", group: "Capture", chord: "o" },

  down: { name: "Next row", group: "List", chord: "j", motion: true },
  up: { name: "Previous row", group: "List", chord: "k", motion: true },
  select: {
    name: "Select or route",
    group: "List",
    chord: "enter",
    motion: true,
  },
  mark: {
    name: "Select for a batch",
    group: "List",
    chord: " ",
    motion: true,
  },
  "mark-down": {
    name: "Select down for a batch",
    group: "List",
    chord: "J",
    motion: true,
  },
  "mark-up": {
    name: "Select up for a batch",
    group: "List",
    chord: "K",
    motion: true,
  },
  "mark-all": { name: "Select all", group: "List" },
  previous: { name: "Previous item", group: "List", chord: "[", motion: true },
  next: { name: "Next item", group: "List", chord: "]", motion: true },
  filter: { name: "Filter", group: "List", chord: "f" },
  search: { name: "Search", group: "List", chord: "/" },
  view: { name: "Show as index", group: "List", chord: "v" },

  write: { name: "Write", group: "Capture box", chord: "e" },

  back: { name: "Back", group: "General", chord: "escape", fixed: true },
  commit: { name: "Save", group: "General", chord: "mod+enter", fixed: true },
  attach: { name: "Attach", group: "General" },
  notices: { name: "Notices", group: "General", chord: "n" },
});

export type CommandId = keyof typeof CATALOGUE;

/** The chord a command answers to, or nothing where it has none. */
export function chordFor(id: CommandId): string | undefined {
  return CATALOGUE[id].chord;
}
