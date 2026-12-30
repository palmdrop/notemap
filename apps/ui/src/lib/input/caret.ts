import { wide } from "../frame/breakpoint";
import { modality } from "./modality.svelte";

/**
 * Whether something just done may put the caret in a line: not a tap on a
 * phone, where the caret raises the keyboard over what was tapped.
 */
export function caretFollows(): boolean {
  return modality.keys || wide();
}

/**
 * Holds where the caret is in the field that has it, for a dialog about to
 * open. The field has it there again the moment the focus comes back: Chromium
 * returns the focus without the caret once a field in the dialog has had it.
 *
 * What is handed back gives the field the focus too, if nothing else has it: a
 * browser returns none from a dialog taken out of the page while open.
 */
export function heldCaret(): () => void {
  const field = document.activeElement;
  if (!(
    field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement
  )) {
    return () => undefined;
  }
  const { selectionStart, selectionEnd, selectionDirection } = field;
  const seat = (): void => {
    if (selectionStart === null) return;
    field.setSelectionRange(
      selectionStart,
      selectionEnd,
      selectionDirection ?? undefined,
    );
  };
  field.addEventListener("focus", seat, { once: true });

  return () => {
    const focused = document.activeElement;
    if (focused === null || focused === document.body) {
      field.focus({ preventScroll: true });
    }
    if (document.activeElement !== field) {
      field.removeEventListener("focus", seat);
    }
  };
}
