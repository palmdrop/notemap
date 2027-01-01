import { CATALOGUE, COMMAND_IDS } from "./catalogue";
import { chord, spoken } from "./keys";

/** What a press comes to when a command is waiting for its key. */
export type Pressed =
  | { readonly kind: "key"; readonly chord: string }
  /** Only a modifier so far: the key it is held for is still to come. */
  | { readonly kind: "waiting" }
  | { readonly kind: "refused"; readonly why: string };

const MODIFIERS = new Set([
  "Alt",
  "AltGraph",
  "CapsLock",
  "Control",
  "Fn",
  "FnLock",
  "Hyper",
  "Meta",
  "NumLock",
  "ScrollLock",
  "Shift",
  "Super",
  "Symbol",
  "SymbolLock",
]);

/** Closing a tab, opening one and opening a window, which no page is handed. */
const BROWSER = new Set(["mod+w", "mod+t", "mod+n"]);

/** Selecting all, copying, pasting, cutting, undoing and redoing, with shift or without. */
const EDITING = new Set(["mod+a", "mod+c", "mod+v", "mod+x", "mod+z", "mod+y"]);

const refused = (why: string): Pressed => ({ kind: "refused", why });

/** The chord a press can give a command, or why it cannot. */
export function pressed(event: KeyboardEvent): Pressed {
  if (MODIFIERS.has(event.key)) return { kind: "waiting" };
  if (event.isComposing || event.key === "Process" || event.key === "Dead") {
    return refused("That key is only part of typing a character.");
  }
  if (event.key === "Unidentified" || event.key === "") {
    return refused("The browser does not say which key that is.");
  }
  if (event.key === "Tab") return refused("Tab moves between controls.");

  const held = chord(event);
  const said = spoken(held);
  const fixed = COMMAND_IDS.find(
    (id) => CATALOGUE[id].fixed && CATALOGUE[id].chord === held,
  );
  if (fixed !== undefined) {
    return refused(`${said} is always ${CATALOGUE[fixed].name}.`);
  }
  const letter = held.toLowerCase();
  if (BROWSER.has(letter)) return refused(`The browser keeps ${said}.`);
  if (EDITING.has(letter)) return refused(`${said} is for editing text.`);
  return { kind: "key", chord: held };
}

/** Whether a browser may answer this chord itself, on some systems and not on others. */
export function mayBeTaken(held: string): boolean {
  return /^(mod|alt)\+/.test(held) || /^(shift\+)?f\d+$/.test(held);
}
