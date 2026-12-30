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
 * Where the caret is in the field that has it, and a way to put it back there
 * once the field has the focus again. Chromium can return the focus from a
 * dialog without the caret, and what is typed next is then lost.
 */
export function heldCaret(): () => void {
  const field = document.activeElement;
  if (!(
    field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement
  )) {
    return () => undefined;
  }
  const { selectionStart, selectionEnd, selectionDirection } = field;
  return () => {
    if (selectionStart === null || document.activeElement !== field) return;
    field.setSelectionRange(
      selectionStart,
      selectionEnd,
      selectionDirection ?? undefined,
    );
  };
}
