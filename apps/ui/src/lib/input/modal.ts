import { heldCaret } from "./caret";

/** Every dialog still in the page, the latest last, each with what waits for it to go. */
const standing: { readonly gone: Promise<void> }[] = [];

/**
 * Once the dialog opened last is out of the page and the focus is back where
 * it was, which is after its way out has been drawn: until then nothing
 * behind it can take the focus. At once where none stands.
 */
export async function modalGone(): Promise<void> {
  await standing.at(-1)?.gone;
}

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
    let left = (): void => undefined;
    const one = { gone: new Promise<void>((done) => (left = done)) };
    standing.push(one);
    return () => {
      if (dialog.open) {
        dialog.close();
        caretBack();
      }
      standing.splice(standing.indexOf(one), 1);
      left();
    };
  };
}
