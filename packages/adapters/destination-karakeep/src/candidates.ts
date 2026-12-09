import {
  NotOffered,
  type CandidateEntry,
  type CandidatesAnswer,
  type CandidatesRequest,
  type Destination,
  type NamingAnswer,
  type NamingRequest,
} from "@notemap/core";
import { CREATE, PLACE_ASSETS } from "@notemap/output-markdown";

import type { Karakeep, KarakeepList } from "./api";
import { LIST_FIELD } from "./capabilities";
import { asKarakeepSettings } from "./settings";

export type Reach = (account: string) => Promise<Karakeep>;

/** Where a list's name stops and its child's begins, in a label. */
const BETWEEN = " / ";

/**
 * Every list a bookmark can be added to, from one answer that already holds
 * them all. Nested lists are offered flat, each labelled by the path through its
 * parents: one request has the whole tree, so descending would only cost
 * keystrokes. The ID is the value and is already the name that survives a
 * rename, so nothing rides beside it.
 */
export function karakeepCandidates(reach: Reach) {
  return async (
    destination: Destination,
    request: CandidatesRequest,
    signal?: AbortSignal,
  ): Promise<CandidatesAnswer> => {
    offered(request);
    const keep = await reach(accountOf(destination));
    const lists = await keep.lists(signal);

    return {
      entries: lists
        .filter(addable)
        .map((list) => entryOf(list, lists))
        .sort((one, two) => one.label.localeCompare(two.label)),
      truncated: false,
    };
  };
}

/** What one list ID is called, by the same path a browse labels it with. */
export function karakeepNaming(reach: Reach) {
  return async (
    destination: Destination,
    request: NamingRequest,
    signal?: AbortSignal,
  ): Promise<NamingAnswer> => {
    offered(request);
    if (request.value === "") return {};

    const keep = await reach(accountOf(destination));
    const lists = await keep.lists(signal);
    const list = lists.find((each) => each.id === request.value);

    return list === undefined ? {} : { entry: entryOf(list, lists) };
  };
}

/**
 * A smart list is a saved search and takes nothing, and a list shared to be
 * read takes nothing from this user either.
 */
function addable(list: KarakeepList): boolean {
  return (
    list.type === "manual" &&
    list.userRole !== "viewer" &&
    list.userRole !== "public"
  );
}

function entryOf(
  list: KarakeepList,
  lists: readonly KarakeepList[],
): CandidateEntry {
  return { label: pathOf(list, lists), value: list.id };
}

function pathOf(list: KarakeepList, lists: readonly KarakeepList[]): string {
  const names = [list.name];
  const seen = new Set([list.id]);
  let parent = list.parentId;

  // A parent it has already passed through would be a loop Karakeep should
  // never answer; stopping there keeps a label from being drawn forever.
  while (parent !== null && !seen.has(parent)) {
    seen.add(parent);
    const above = lists.find((each) => each.id === parent);
    if (above === undefined) break;
    names.unshift(above.name);
    parent = above.parentId;
  }

  return names.join(BETWEEN);
}

function offered(request: {
  readonly capability: string;
  readonly field: string;
}): void {
  if (
    (request.capability !== CREATE && request.capability !== PLACE_ASSETS) ||
    request.field !== LIST_FIELD
  ) {
    throw new NotOffered(
      `${request.capability} has no candidates for its ${request.field} field`,
    );
  }
}

function accountOf(destination: Destination): string {
  const settings = asKarakeepSettings(destination.settings);
  if (settings === undefined) {
    throw new Error(`${destination.name} has no readable karakeep settings`);
  }
  return settings.account;
}
