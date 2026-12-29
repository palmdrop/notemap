import { resizes } from "$lib/frame/resizes";

type Clamped = {
  readonly element: HTMLElement;
  readonly tell: (over: number) => void;
};

function hiddenLines(element: HTMLElement): number {
  const line = Number.parseFloat(getComputedStyle(element).lineHeight);
  const cut = element.scrollHeight - element.clientHeight;
  if (!Number.isFinite(line) || line <= 0 || cut <= 1) return 0;
  // What is cut off holds the space set between blocks too, which is not lines.
  const bottom = element.getBoundingClientRect().top + element.clientHeight;
  let gaps = 0;
  for (const block of element.querySelectorAll("*")) {
    if (block.getBoundingClientRect().top >= bottom)
      gaps += Number.parseFloat(getComputedStyle(block).marginTop) || 0;
  }
  return Math.round((cut - gaps) / line);
}

const watching = resizes<Clamped>((changed) => {
  const measured = changed.map(({ held }) => ({
    held,
    over: hiddenLines(held.element),
  }));
  for (const { held, over } of measured) held.tell(over);
});

/**
 * Tells `element`'s clamp how many lines it cuts off, once the browser has laid
 * it out and again as the measure changes with the window, until the returned
 * function lets go.
 */
export function clamped(
  element: HTMLElement,
  tell: (over: number) => void,
): () => void {
  return watching(element, { element, tell });
}
