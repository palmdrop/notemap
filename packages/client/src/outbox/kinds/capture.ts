import { answered } from "#api/http";
import { namedIn, uploaded } from "#assets/assets";
import { optimisticItem } from "#capture/envelope";
import type { Applied } from "#state/applied";
import { arrived, forget } from "#state/cache";
import { replacing, type Handler } from "../handler";

export const capture: Handler<"capture"> = {
  targets: (operation) => [operation.envelope.id],
  classification: ({ envelope }) =>
    (envelope.tags ?? []).map((tag) => ({ item: envelope.id, tag })),
  revises: () => [],
  assets: ({ envelope }) => namedIn(envelope.payload),
  // One still to send has no answer about its own item to be drawn over.
  redraw: false,

  apply(state, operation): Applied {
    const item = optimisticItem(operation.envelope);

    return {
      state: arrived(state, item),
      undo: (current) => forget(current, [item.id]),
    };
  },

  async send(sending, operation) {
    await uploaded(sending, namedIn(operation.envelope.payload));

    const outcome = await answered(
      sending.api.POST("/v1/captures", { body: operation.envelope }),
    );
    return replacing(outcome.item);
  },
};
