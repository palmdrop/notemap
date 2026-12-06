/**
 * A field as tall as what it holds, so none of it is hidden behind a scroll
 * of its own: fitted again as it is typed into, as `held` changes from
 * outside, and as a new width rewraps it.
 */
export function fitted(held: () => string) {
  return (field: HTMLTextAreaElement) => {
    const fit = () => {
      field.style.height = "auto";
      const edges = field.offsetHeight - field.clientHeight;
      field.style.height = `${String(field.scrollHeight + edges)}px`;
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
    field.addEventListener("input", fit);

    return () => {
      rewrapped.disconnect();
      field.removeEventListener("input", fit);
      field.style.height = "";
    };
  };
}
