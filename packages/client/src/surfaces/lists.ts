import { combineLatest, type Observable } from "rxjs";

import type { Item } from "#api/types";
import type { ClientState } from "#state/cache";
import { sameFilter, WHOLE, type Surface } from "#state/filters";
import { drawnFrom, fromCache, reading } from "#state/pages";
import { derived } from "../observable/observable";
import type { ListState } from "../types";
import { PAGE } from "./reads";

/** A projection rebuilds its array every time, so identity alone never matches. */
function sameList(one: ListState, other: ListState): boolean {
  return (
    one.loading === other.loading &&
    one.order === other.order &&
    one.by === other.by &&
    sameFilter(one.filter, other.filter) &&
    one.more === other.more &&
    one.fromCache === other.fromCache &&
    one.failure === other.failure &&
    one.items.length === other.items.length &&
    one.items.every((item, at) => item === other.items[at])
  );
}

function listOf(
  state: ClientState,
  surface: Surface,
  answering: boolean,
): ListState {
  const page = reading(state, surface);
  const drawn = fromCache(page);
  // Until the pool answers or fails to, what the cache holds stands in for the
  // first page and no more of it. A pool found out of reach has failed to,
  // whatever its read is still waiting on.
  const whole = page.failure !== undefined || !answering;
  const items = drawn
    ? drawnFrom(state, surface).slice(0, whole ? undefined : PAGE)
    : page.ids
        .map((id) => state.items.get(id))
        .filter((item): item is Item => item !== undefined);

  return {
    items,
    order: page.order,
    by: page.by,
    filter: page.filter ?? WHOLE,
    loading: page.loading,
    more: !page.exhausted,
    fromCache: drawn,
    ...(page.failure === undefined ? {} : { failure: page.failure }),
  };
}

/** A surface's list as a shell draws it, emitted only when something it draws changed. */
export function listed(
  state: Observable<ClientState>,
  answering: Observable<boolean>,
  surface: Surface,
): Observable<ListState> {
  return derived(
    combineLatest([state, answering]),
    ([current, yes]) => listOf(current, surface, yes),
    sameList,
  );
}
