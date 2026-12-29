export type Resized<T> = {
  readonly entry: ResizeObserverEntry;
  /** What the element was watched with. */
  readonly held: T;
};

/**
 * One `ResizeObserver` for every element watched through it, so the elements
 * that changed together are heard in one call, to be read every one before
 * any is written: a write between two reads lays the page out again for the
 * second. Let go of once nothing is watched.
 */
export function resizes<T>(
  heard: (changed: readonly Resized<T>[]) => void,
): (element: Element, held: T) => () => void {
  const watched = new Map<Element, T>();
  let observer: ResizeObserver | undefined;

  function told(entries: readonly ResizeObserverEntry[]): void {
    const changed: Resized<T>[] = [];
    for (const entry of entries) {
      if (watched.has(entry.target))
        changed.push({ entry, held: watched.get(entry.target) as T });
    }
    heard(changed);
  }

  return (element, held) => {
    watched.set(element, held);
    observer ??= new ResizeObserver(told);
    observer.observe(element);
    return () => {
      if (!watched.delete(element)) return;
      observer?.unobserve(element);
      if (watched.size > 0) return;
      observer?.disconnect();
      observer = undefined;
    };
  };
}
