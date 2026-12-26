import {
  saidBy,
  type Item,
  type ManualMark,
  type RoutingRecord,
} from "@notemap/client";

import { itemHref } from "$components/item/href";

import { client } from "../client/client";
import { aboutItem } from "../item/excerpt";
import { notices } from "../status/notices.svelte";
import { DISCARD, MANUAL } from "./processing";
import { amendedKey, cancelledKey, discardedKey, keyFor } from "./routing";
import { MANUAL_UNDONE } from "../status/said";

/**
 * The two decisions that need no destination and no second step, taken from
 * wherever an item is drawn. Each acts at once and says so in the status line with
 * the way back beside it while it lingers. The item keeps a way back of its
 * own: `unarchive` on the row, `undo` on the record.
 */

export function discard(item: Item): void {
  const id = item.id;
  const about = aboutItem(item);

  void client.archive(id).catch((error: unknown) => {
    notices.raise({ what: saidBy(error), about, alarm: true });
  });

  notices.raise({
    what: "discarded",
    about,
    href: itemHref(id),
    only: DISCARD,
    settles: discardedKey(id),
    offer: {
      label: "undo",
      take: () => {
        void client
          .unarchive(id)
          .then(() => notices.raise({ what: "undiscarded", about }))
          .catch(() => {
            notices.raise({ what: "could not undo", about, alarm: true });
          });
      },
    },
  });
}

/**
 * Routing whose destination is the person, saying where it went or nothing at
 * all. The pool records it, so what is said here is keyed to the record and
 * the log's own entry adds nothing. Answers why it failed, or nothing.
 */
export async function manual(
  id: string,
  mark: ManualMark = {},
  /** The item's words, where they are held, for the status line. */
  about?: string,
): Promise<string | undefined> {
  const said = about === undefined ? {} : { about };
  try {
    const record = await client.routing.markProcessed(id, mark);
    notices.raise({
      what: "manual",
      ...said,
      href: itemHref(id),
      only: MANUAL,
      key: keyFor(record.id),
      settles: keyFor(record.id),
      offer: {
        label: "undo",
        take: () => {
          void client.routing
            .cancel(record.id, id)
            .then(() =>
              notices.raise({
                what: MANUAL_UNDONE,
                ...said,
                key: cancelledKey(record.id),
              }),
            )
            .catch(() => {
              notices.raise({ what: "could not undo", ...said, alarm: true });
            });
        },
      },
    });
    return undefined;
  } catch (error) {
    return saidBy(error);
  }
}

/** Says again where a mark went. Answers why it failed, or nothing. */
export async function amend(
  record: RoutingRecord,
  mark: ManualMark,
  about?: string,
): Promise<string | undefined> {
  try {
    await client.routing.amend(record.id, record.item, mark);
    notices.mark(amendedKey(record.id, mark));
    notices.raise({
      what: "manual changed",
      ...(about === undefined ? {} : { about }),
    });
    return undefined;
  } catch (error) {
    return saidBy(error);
  }
}
