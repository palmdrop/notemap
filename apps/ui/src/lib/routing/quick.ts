import { saidBy, type Item } from "@notemap/client";

import { itemHref } from "$components/item/href";

import { client } from "../client/client";
import { aboutItem } from "../item/excerpt";
import { notices } from "../status/notices.svelte";
import { DISCARD, MANUAL } from "./processing";
import { cancelledKey, discardedKey, keyFor } from "./routing";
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
 * Routing whose destination is the person, with nothing said about where. The
 * pool records it, so what is said here is keyed to the record and the log's
 * own entry adds nothing.
 */
export async function manual(item: Item): Promise<void> {
  const id = item.id;
  const about = aboutItem(item);

  try {
    const record = await client.routing.markProcessed(id);
    notices.raise({
      what: "manual",
      about,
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
                about,
                key: cancelledKey(record.id),
              }),
            )
            .catch(() => {
              notices.raise({ what: "could not undo", about, alarm: true });
            });
        },
      },
    });
  } catch (error) {
    notices.raise({ what: saidBy(error), about, alarm: true });
  }
}
