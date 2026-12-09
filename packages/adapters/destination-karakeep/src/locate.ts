import type { Destination, LocateRequest, Presence } from "@notemap/core";

import type { Reach } from "./candidates";
import { asKarakeepArguments } from "./capabilities";
import { asKarakeepSettings } from "./settings";

/**
 * Whether each bookmark the record names is still there — and, where the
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

    const ids =
      request.pointers ??
      (request.pointer === undefined || request.pointer === ""
        ? []
        : [request.pointer]);
    if (ids.length === 0) return { kind: "unknown" };

    const keep = await reach(settings.account);
    const list = asKarakeepArguments(request.arguments)?.list;

    let found = 0;
    for (const id of ids) {
      const there =
        list === undefined
          ? (await keep.bookmark(id, signal)) !== undefined
          : (await keep.listsOf(id, signal))?.includes(list) === true;
      if (there) found += 1;
    }

    return found === 0
      ? { kind: "absent" }
      : { kind: "present", found, of: ids.length };
  };
}
