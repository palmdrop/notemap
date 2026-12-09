import type { Destination, LocateRequest, Presence } from "@notemap/core";

import type { Reach } from "./candidates";
import { asKarakeepArguments } from "./capabilities";
import { asKarakeepSettings } from "./settings";

/**
 * Whether the bookmark the record names is still there — and, where the
 * decision named a list, still in it: a bookmark taken out of a list goes on
 * existing, so being in the list is what was routed.
 */
export function karakeepLocate(reach: Reach) {
  return async (
    destination: Destination,
    request: LocateRequest,
    signal?: AbortSignal,
  ): Promise<Presence> => {
    const settings = asKarakeepSettings(destination.settings);
    if (settings === undefined) {
      throw new Error(`${destination.name} has no readable karakeep settings`);
    }

    const id = request.pointer;
    if (id === undefined || id === "") return { kind: "unknown" };

    const keep = await reach(settings.account);
    const list = asKarakeepArguments(request.arguments)?.list;

    if (list === undefined) {
      const held = await keep.bookmark(id, signal);
      return held === undefined
        ? { kind: "absent" }
        : { kind: "present", found: 1, of: 1 };
    }

    const lists = await keep.listsOf(id, signal);
    return lists?.includes(list) === true
      ? { kind: "present", found: 1, of: 1 }
      : { kind: "absent" };
  };
}
