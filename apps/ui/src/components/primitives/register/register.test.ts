import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, expect, test, vi } from "vitest";

import { SHOWN_AFTER } from "$components/primitives/marks/Asking.svelte";
import { NO_MORE_OFFLINE } from "$lib/status/said";

import Heading from "./Heading.svelte";
import More from "./More.svelte";
import Fixture from "./Register.fixture.svelte";

const SUNDAY = {
  span: "day",
  key: "day:2026-09-13",
  word: "sunday",
  date: "2026-09-13",
} as const;

/** The row draws the selection, as a band behind both cells; the cells say only that they are in it. */
test("a selected row's cells say so, and draw no box of their own", () => {
  const { container, rerender } = render(Fixture, { selected: false });
  const cells = () => [...container.querySelectorAll("[data-selected]")];

  expect(cells()).toEqual([]);

  void rerender({ selected: true });
  expect(cells()).toHaveLength(2);
  const [rail, body] = cells() as HTMLElement[];
  expect(rail?.className).not.toContain("border");
  expect(body?.className).not.toContain("border");
});

test("a whole cell selects the row it belongs to", async () => {
  const picked = vi.fn();
  render(Fixture, { onpick: picked });

  await fireEvent.click(screen.getByText("the rail"));
  await fireEvent.click(screen.getByText("the body"));

  expect(picked).toHaveBeenCalledTimes(2);
});

/** A tag is worth clicking for its own sake, and is not the row's click. */
test("a control inside a cell is not the cell's click", async () => {
  const picked = vi.fn();
  render(Fixture, { onpick: picked });

  await fireEvent.click(screen.getByRole("button", { name: "a tag" }));

  expect(picked).not.toHaveBeenCalled();
});

test("the foot offers the next page, or says why it cannot", async () => {
  const more = vi.fn();
  const { rerender } = render(More, {
    loading: false,
    offline: false,
    failed: false,
    onmore: more,
  });

  await fireEvent.click(screen.getByRole("button", { name: "Load more" }));
  expect(more).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(NO_MORE_OFFLINE)).toBeNull();

  void rerender({ loading: true, offline: false, failed: false, onmore: more });
  expect(screen.getByRole("button", { name: /Load more/ })).toHaveProperty(
    "disabled",
    true,
  );

  // Not a disabled action: offline there is no page to promise, only a reason.
  void rerender({ loading: false, offline: true, failed: false, onmore: more });
  expect(screen.getByText(NO_MORE_OFFLINE)).toBeDefined();
  expect(screen.queryByRole("button")).toBeNull();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function watchingTheFoot() {
  const seen: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(
        callback: (entries: Array<{ isIntersecting: boolean }>) => void,
      ) {
        seen.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
  return (...readings: boolean[]) => {
    const entries = readings.map((isIntersecting) => ({ isIntersecting }));
    for (const callback of seen) callback(entries);
  };
}

const reading = { loading: false, offline: false, failed: false };

test("the foot asks for the next page when it scrolls near", async () => {
  const scroll = watchingTheFoot();
  const more = vi.fn();
  render(More, { ...reading, onmore: more });

  expect(more).not.toHaveBeenCalled();
  scroll(true);
  await vi.waitFor(() => {
    expect(more).toHaveBeenCalledTimes(1);
  });
});

test("a page that lands with the foot still near asks for the next", async () => {
  const scroll = watchingTheFoot();
  const more = vi.fn();
  const { rerender } = render(More, { ...reading, onmore: more });

  scroll(true);
  await vi.waitFor(() => {
    expect(more).toHaveBeenCalledTimes(1);
  });

  await rerender({ ...reading, loading: true, onmore: more });
  await rerender({ ...reading, onmore: more });
  expect(more).toHaveBeenCalledTimes(2);
});

test("of readings that arrive together, the newest is where the foot is", async () => {
  const scroll = watchingTheFoot();
  const more = vi.fn();
  const { rerender } = render(More, { ...reading, onmore: more });

  // Near while the page was short, then pushed away by what was drawn.
  scroll(true, false);
  await rerender({ ...reading, loading: true, onmore: more });
  await rerender({ ...reading, onmore: more });

  expect(more).not.toHaveBeenCalled();
});

test("a read that failed is not asked for again by scrolling", async () => {
  const scroll = watchingTheFoot();
  const more = vi.fn();
  const { rerender } = render(More, { ...reading, onmore: more });

  scroll(true);
  await vi.waitFor(() => {
    expect(more).toHaveBeenCalledTimes(1);
  });

  await rerender({ ...reading, loading: true, onmore: more });
  await rerender({ ...reading, failed: true, onmore: more });
  expect(more).toHaveBeenCalledTimes(1);

  // A press is how it is asked for again.
  await fireEvent.click(screen.getByRole("button", { name: "Load more" }));
  expect(more).toHaveBeenCalledTimes(2);
});

test("the foot asks for nothing while offline", async () => {
  const scroll = watchingTheFoot();
  const more = vi.fn();
  render(More, { ...reading, offline: true, onmore: more });

  scroll(true);
  await Promise.resolve();
  expect(more).not.toHaveBeenCalled();
});

test("the first page read is a skeleton of the list's view, there being nothing yet to have more of", () => {
  const { unmount } = render(More, {
    ...reading,
    loading: true,
    first: true,
    onmore: vi.fn(),
  });

  expect(screen.queryByRole("button")).toBeNull();
  expect(document.querySelector("[data-skeleton='rows']")).not.toBeNull();
  unmount();

  render(More, {
    ...reading,
    loading: true,
    first: true,
    view: "lines",
    onmore: vi.fn(),
  });
  expect(document.querySelector("[data-skeleton='lines']")).not.toBeNull();
});

test("before the pool has answered for the first page, the foot is a skeleton, whether or not the read has set out", async () => {
  const scroll = watchingTheFoot();
  const more = vi.fn();
  const { rerender } = render(More, {
    ...reading,
    first: true,
    answered: false,
    onmore: more,
  });

  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  expect(document.querySelector("[data-skeleton]")).not.toBeNull();
  scroll(true);
  await Promise.resolve();
  expect(more).not.toHaveBeenCalled();

  // A first read that failed is asked for again by a press.
  await rerender({
    ...reading,
    failed: true,
    first: true,
    answered: false,
    onmore: more,
  });
  expect(screen.getByRole("button", { name: "Load more" })).toBeDefined();
});

test("the foot is watched whenever it is drawn, and not while a skeleton stands in for it", async () => {
  const watched: Element[] = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe(target: Element) {
        if (!(target instanceof Element)) throw new TypeError("not an element");
        watched.push(target);
      }
      disconnect() {}
    },
  );
  const { rerender } = render(More, {
    ...reading,
    loading: false,
    first: true,
    onmore: vi.fn(),
  });
  expect(watched).toHaveLength(1);

  await rerender({ ...reading, loading: true, first: true, onmore: vi.fn() });
  expect(document.querySelector("[data-skeleton]")).not.toBeNull();

  await rerender({ ...reading, loading: false, first: false, onmore: vi.fn() });
  expect(watched).toHaveLength(2);
  vi.unstubAllGlobals();
});

test("the foot says how much is shown, and turns while it loads", async () => {
  vi.useFakeTimers();
  try {
    render(More, { ...reading, loading: true, shown: 25, onmore: vi.fn() });

    const button = screen.getByRole("button", { name: /Load more/ });
    expect(button.getAttribute("aria-busy")).toBe("true");
    await vi.advanceTimersByTimeAsync(SHOWN_AFTER);
    expect(button.querySelector("[data-spinner]")).not.toBeNull();
    expect(screen.getByText("25 shown")).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

/** Where the heading would be drawn, as the browser would lay it out. */
function laidAt(top: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    top,
    bottom: top + 36,
    height: 36,
  } as DOMRect);
}

test("a day's heading says its word, its date and its count", () => {
  const { container } = render(Heading, { heading: SUNDAY, count: 2 });

  expect(container.textContent?.replace(/\s+/g, " ").trim()).toBe(
    "sunday 2026-09-13 2",
  );
  expect(screen.getByLabelText("2 on this day")).toBeDefined();
});

test("a month's or a year's heading says its word and its count, and no date", () => {
  const { container } = render(Heading, {
    heading: { span: "month", key: "month:2025-11", word: "november 2025" },
    count: 3,
  });

  expect(container.textContent?.replace(/\s+/g, " ").trim()).toBe(
    "november 2025 3",
  );
  expect(container.querySelector("time")).toBeNull();
  expect(screen.getByLabelText("3 in this month")).toBeDefined();
});

test("a day's heading spans the screen once it reaches the top, and not before", async () => {
  laidAt(300);
  const { container } = render(Heading, { heading: SUNDAY });
  const heading = () => container.querySelector("[data-heading]")!;

  await vi.waitFor(() => {
    expect(heading().hasAttribute("data-stuck")).toBe(false);
  });

  laidAt(0);
  await fireEvent.scroll(window);
  await vi.waitFor(() => {
    expect(heading().hasAttribute("data-stuck")).toBe(true);
  });

  // Arriving under the one held there is not yet holding: that one still shows.
  laidAt(30);
  await fireEvent.scroll(window);
  await vi.waitFor(() => {
    expect(heading().hasAttribute("data-stuck")).toBe(false);
  });
});

test("a day's heading holds where its sticky top puts it, under the header", async () => {
  laidAt(300);
  const { container } = render(Heading, { heading: SUNDAY });
  const heading = () => container.querySelector<HTMLElement>("[data-heading]")!;
  heading().style.top = "55px";
  await fireEvent(window, new Event("resize"));

  laidAt(55);
  await fireEvent.scroll(window);
  await vi.waitFor(() => {
    expect(heading().hasAttribute("data-stuck")).toBe(true);
  });

  laidAt(0);
  await fireEvent.scroll(window);
  await vi.waitFor(() => {
    expect(heading().hasAttribute("data-stuck")).toBe(false);
  });
});
