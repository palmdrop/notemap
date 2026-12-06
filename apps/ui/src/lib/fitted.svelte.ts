/**
 * A field as tall as what it holds, so none of it is hidden behind a scroll
 * of its own: fitted again as `held` changes, typed or set from outside, and
 * as a new width rewraps it.
 */
export function fitted(held: () => string) {
  return (field: HTMLTextAreaElement) => {
    const fit = () => {
      // Measuring lets the field fall to one line for a moment, and a page
      // shorter than where it was scrolled to would be pulled up with it.
      const page = document.scrollingElement ?? undefined;
      const scrolled = page?.scrollTop ?? 0;
      field.style.height = "auto";
      const edges = field.offsetHeight - field.clientHeight;
      field.style.height = `${String(field.scrollHeight + edges)}px`;
      if (page !== undefined && page.scrollTop !== scrolled) {
        page.scrollTop = scrolled;
      }
    };

    $effect(() => {
      held();
      fit();
    });

    let wide = field.clientWidth;
    const rewrapped = new ResizeObserver(() => {
      if (field.clientWidth === wide) return;
      wide = field.clientWidth;
      fit();
    });
    rewrapped.observe(field);

    return () => {
      rewrapped.disconnect();
      field.style.height = "";
    };
  };
}
