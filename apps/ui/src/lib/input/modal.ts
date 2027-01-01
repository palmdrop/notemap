import { heldCaret } from "./caret";

/** A dialog in the page, and when it is out of it with the focus back where it was. */
export type Standing = { readonly gone: Promise<void> };

/** Every dialog still in the page, its way out included, the latest last. */
const standing: Standing[] = [];

/** The dialog opened last, until which has gone nothing behind it can take the focus. */
export function topModal(): Standing | undefined {
  return standing.at(-1);
}

/** Marks the root while the page is behind a dialog, which is when it does not scroll. */
function holdPage(): void {
  document.documentElement.toggleAttribute("data-behind", standing.length > 0);
}

/**
 * Attached to a `<dialog>`: open as a modal for as long as it is drawn, the
 * page behind it held, with the focus on what `first` finds in it. The caret
 * goes back to the field it was in, whether the dialog is closed or only taken
 * out of the page.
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
    holdPage();
    return () => {
      if (dialog.open) {
        dialog.close();
        caretBack();
      }
      standing.splice(standing.indexOf(one), 1);
      holdPage();
      left();
    };
  };
}
