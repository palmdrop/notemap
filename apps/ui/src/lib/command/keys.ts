/** Whether the key was pressed in something a person is writing in. */
export function writing(target: EventTarget | null): target is HTMLElement {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/** Option on a Mac types characters, where Alt elsewhere only holds them. */
function onMac(): boolean {
  return /^(Mac|iPhone|iPad)/.test(navigator.platform);
}

/**
 * Which modifiers are held for their own sake, those that only typed the
 * character left out: AltGr, which Windows reports as ctrl and alt together,
 * and Option on a Mac.
 */
function heldWith(event: KeyboardEvent): { mod: boolean; alt: boolean } {
  const mod = event.metaKey || event.ctrlKey;
  if (event.key.length !== 1) return { mod, alt: event.altKey };
  if (event.getModifierState("AltGraph")) {
    return {
      mod: event.metaKey || (event.ctrlKey && !event.altKey),
      alt: false,
    };
  }
  return { mod, alt: event.altKey && (mod || !onMac()) };
}

/**
 * The chord a keydown is, normalised so a binding can name it once. A
 * printable character *is* the chord and shift is never named beside it —
 * `event.key` already reads `D` for a capital and `+` for the punctuation —
 * so only a named key lowercases and takes `mod` and `shift` as prefixes:
 * `enter`, `mod+enter`, `shift+tab`. `mod` is either physical key, which is
 * what lets the same chord match on every platform. A character typed with
 * AltGr or Option is the character alone.
 */
export function chord(event: KeyboardEvent): string {
  const printable = event.key.length === 1;
  const name = printable ? event.key : event.key.toLowerCase();

  const parts: string[] = [];
  const { mod, alt } = heldWith(event);
  if (mod) parts.push("mod");
  if (alt) parts.push("alt");
  if (!printable && event.shiftKey) parts.push("shift");
  parts.push(name);

  return parts.join("+");
}

/** A key that deletes or moves the caret, by more where a modifier is held. */
const EDITS =
  /(^|\+)(backspace|delete|home|end|pageup|pagedown|arrow(up|down|left|right))$/;

/**
 * Whether a field takes this chord for itself: a character, or a key that
 * writes, deletes or moves the caret.
 */
export function types(held: string): boolean {
  if (held.length === 1 || EDITS.test(held)) return true;
  return !/^(mod|alt)\+/.test(held) && !/^(shift\+)?(f\d+|escape)$/.test(held);
}

/**
 * Whether the press is `mod+enter`: the one chord that commits from inside a
 * field, where `⏎` is a new line or a completion. A field whose commit is its
 * own handles it; one whose commit is the surface's leaves the press alone.
 */
export function commits(event: KeyboardEvent): boolean {
  return (
    event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.shiftKey
  );
}

/** Controls the browser clicks when the key lands on them, focused. */
const CLICKED = ["BUTTON", "A", "SUMMARY"];

/**
 * Whether the browser will turn this press into a click on whatever has the
 * focus. A control reached by tab answers for `⏎` and `space` itself, so a
 * command taking the same press would act twice, on two different things.
 */
export function activates(event: KeyboardEvent): boolean {
  if (event.key !== "Enter" && event.key !== " ") return false;
  if (event.ctrlKey || event.metaKey) return false;

  const target = event.target;
  return (
    target instanceof HTMLElement &&
    (CLICKED.includes(target.tagName) ||
      target.getAttribute("role") === "button")
  );
}

const SAID: Record<string, string> = {
  mod: "Ctrl",
  alt: "Alt",
  shift: "Shift",
  enter: "Enter",
  escape: "Esc",
  " ": "Space",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  pageup: "Page up",
  pagedown: "Page down",
};

/** A chord as a tooltip says it: `mod+enter` is `Ctrl+Enter`, `escape` is `Esc`. */
export function spoken(held: string): string {
  return held
    .split("+")
    .map(
      (part) =>
        SAID[part] ??
        (part.length > 1 ? part.charAt(0).toUpperCase() + part.slice(1) : part),
    )
    .join("+");
}
