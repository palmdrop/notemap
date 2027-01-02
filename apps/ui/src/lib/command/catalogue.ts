/** The heading a command stands under in a list of them all. */
export type Group =
  | "Capture"
  | "List"
  | "New capture"
  | "Refused capture"
  | "Routing record"
  | "Settings"
  | "General"
  | "Go to";

export type Entry = {
  /** What it is called, where the surface publishing it gives no label of its own. */
  readonly name: string;
  readonly group: Group;
  /** The key it answers to unless a person chose another. */
  readonly chord?: string;
  /** Moves through a surface, or marks what is on it, rather than doing a deed. */
  readonly motion?: true;
  /** Offered on every page, so listed after what is a page's own. */
  readonly everywhere?: true;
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
  "undo-mark": { name: "Undo mark", group: "Capture" },
  "copy-refused": { name: "Copy", group: "Refused capture" },
  "edit-refused": { name: "Edit", group: "Refused capture" },
  "delete-refused": { name: "Delete", group: "Refused capture" },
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
  "step-back": {
    name: "Back one step",
    group: "List",
    chord: "h",
    motion: true,
  },
  "step-in": {
    name: "Into a folder",
    group: "List",
    chord: "l",
    motion: true,
  },
  "mark-all": { name: "Select all", group: "List" },
  previous: { name: "Previous item", group: "List", chord: "[" },
  next: { name: "Next item", group: "List", chord: "]" },
  filter: { name: "Filter", group: "List", chord: "f" },
  "clear-filters": { name: "Clear filters", group: "List" },
  search: { name: "Search", group: "List", chord: "/" },
  view: { name: "Show as index", group: "List", chord: "v" },
  order: { name: "Order", group: "List" },
  "log-view": { name: "Views", group: "List" },

  write: { name: "Write", group: "New capture", chord: "e" },
  "clear-draft": { name: "Clear draft", group: "New capture" },

  "cancel-route": {
    name: "Cancel route",
    group: "Routing record",
    chord: "x",
  },
  "change-mark": { name: "Change mark", group: "Routing record" },
  withdraw: { name: "Withdraw", group: "Routing record" },
  reinstate: { name: "Reinstate", group: "Routing record" },
  "open-destination": {
    name: "Open at the destination",
    group: "Routing record",
  },
  "take-back": {
    name: "Take back a routing record",
    group: "Routing record",
  },
  "copy-path": { name: "Copy path", group: "Routing record" },
  "save-template": { name: "Save as template", group: "Routing record" },

  "new-destination": { name: "Add a destination", group: "Settings" },
  "new-template": { name: "Add a template", group: "Settings" },
  "new-account": { name: "Add an account", group: "Settings" },
  "new-token": { name: "Add a token", group: "Settings" },
  "revoke-token": { name: "Revoke a token", group: "Settings" },
  check: { name: "Check again", group: "Settings" },
  retire: { name: "Disable", group: "Settings" },
  unretire: { name: "Enable", group: "Settings" },
  delete: { name: "Delete", group: "Settings" },
  reclaim: { name: "Reclaim storage", group: "Settings" },
  "reset-keys": { name: "Reset all shortcuts", group: "Settings" },
  "sign-out": { name: "Sign out", group: "Settings" },

  back: { name: "Back", group: "General", chord: "escape", fixed: true },
  commit: { name: "Save", group: "General", chord: "mod+enter", fixed: true },
  attach: { name: "Attach", group: "General" },
  "new-capture": { name: "New capture", group: "General", everywhere: true },
  notices: { name: "Notices", group: "General", chord: "n", everywhere: true },
  "clear-notices": { name: "Clear notices", group: "General" },
  theme: { name: "Theme", group: "General", everywhere: true },
  "command-palette": {
    name: "Command palette",
    group: "General",
    chord: "mod+k",
  },

  "go-queue": { name: "Queue", group: "Go to" },
  "go-feed": { name: "Feed", group: "Go to" },
  "go-log": { name: "Log", group: "Go to" },
  "go-settings": { name: "Settings", group: "Go to" },
  "go-destinations": { name: "Settings → Destinations", group: "Go to" },
  "go-templates": { name: "Settings → Templates", group: "Go to" },
  "go-accounts": { name: "Settings → Accounts", group: "Go to" },
  "go-pool": { name: "Settings → Pool settings", group: "Go to" },
  "go-keys": { name: "Settings → Keyboard shortcuts", group: "Go to" },
  "go-access": { name: "Settings → Access", group: "Go to" },
  "go-server": { name: "Settings → Server", group: "Go to" },
  "go-storage": { name: "Settings → Storage", group: "Go to" },
  "go-appearance": { name: "Settings → Appearance", group: "Go to" },
});

export type CommandId = keyof typeof CATALOGUE;

/**
 * What a command was called in an earlier release, with what it is called now.
 * A key somebody chose is held by the pool under the id it was chosen on.
 */
export const RENAMED: Readonly<Record<string, CommandId>> = {};

export const COMMAND_IDS = Object.keys(CATALOGUE) as readonly CommandId[];

function isCommand(id: string): id is CommandId {
  return Object.hasOwn(CATALOGUE, id);
}

/** A name with what it belongs to before it, which `General` is not worth saying of. */
export function saidUnder(group: Group, name: string): string {
  return group === "General" ? name : `${group}: ${name}`;
}

/**
 * A command's name, or its id where this shell does not know it. Where two
 * have the same name it is a capture's, and the other's heading is said first.
 */
export function nameOf(id: string): string {
  const known = isCommand(id)
    ? id
    : Object.hasOwn(RENAMED, id)
      ? RENAMED[id]
      : undefined;
  if (known === undefined) return id;
  const { name, group } = CATALOGUE[known];
  const alone = COMMAND_IDS.every(
    (other) => other === known || CATALOGUE[other].name !== name,
  );
  return alone || group === "Capture" ? name : saidUnder(group, name);
}
