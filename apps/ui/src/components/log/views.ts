import type { ActionKind } from "@notemap/client";

import { kindsOfView, VIEW_NAMES, type ViewName } from "$lib/log/kinds";

export type View = {
  readonly name: ViewName;
  readonly kinds: readonly ActionKind[];
};

/**
 * The readings a log is narrowed to. Each is a set of the pool's own kinds, and
 * the URL carries the kinds rather than the name, so a link somebody wrote by
 * hand reads the same way as one of these.
 */
export const VIEWS: readonly View[] = VIEW_NAMES.map((name) => ({
  name,
  kinds: kindsOfView(name),
}));

export const KIND_PARAM = "kind";

/** The kinds a URL names, or nothing where it names none. */
export function kindsIn(url: URL): readonly ActionKind[] | undefined {
  const said = url.searchParams.get(KIND_PARAM);
  if (said === null || said === "") return undefined;
  return said.split(",") as ActionKind[];
}

/** The views a set of kinds holds whole: what a filter draws as taken. */
export function viewsIn(
  kinds: readonly ActionKind[] | undefined,
): readonly View[] {
  return kinds === undefined
    ? []
    : VIEWS.filter((view) => view.kinds.every((kind) => kinds.includes(kind)));
}

/**
 * The kinds read once one view is taken into the reading or out of it. What a
 * reading holds is the union of its views, so a kind a hand-written link named
 * outside every view it holds whole goes with the first change. None taken is
 * the whole log.
 */
export function toggled(
  kinds: readonly ActionKind[] | undefined,
  view: View,
): readonly ActionKind[] | undefined {
  const held = viewsIn(kinds);
  const taken = held.includes(view)
    ? held.filter((one) => one !== view)
    : [...held, view];
  return taken.length === 0 ? undefined : taken.flatMap((one) => one.kinds);
}
