import { heldCaret } from "./caret";

/**
 * Attached to a `<dialog>`: open as a modal for as long as it is drawn, with
 * the focus on what `first` finds in it. The caret goes back to the field it
 * was in, whether the dialog is closed or only taken out of the page.
 */
export function modal(
  first: (dialog: HTMLDialogElement) => HTMLElement | null | undefined,
): (dialog: HTMLDialogElement) => () => void {
  return (dialog) => {
    const caretBack = heldCaret();
    dialog.showModal();
    // A panel is still off the edge as it slides in, and a dialog scrolling to
    // the focus makes it overshoot and jump back.
    first(dialog)?.focus({ preventScroll: true });
    return () => {
      if (!dialog.open) return;
      dialog.close();
      caretBack();
    };
  };
}
