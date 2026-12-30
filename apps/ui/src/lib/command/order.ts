import type { Key, Order } from "@notemap/client";

import { ENDS, KEYS, type Surface } from "../list/order";
import { turnTo } from "../list/turn";

import type { Choice, Command } from "./command";

/** The end a list is read from, and for the feed the time it is read by. */
export function orderCommand(
  surface: Surface,
  at: { readonly order: Order; readonly by: Key; readonly reading: boolean },
): Command {
  const choice = <T extends Order | Key>(
    { value, word }: { readonly value: T; readonly word: string },
    held: T,
    turn: (to: T) => void,
  ): Choice => ({
    key: value,
    label: word,
    on: value === held,
    run: () => {
      if (value !== held) turn(value);
    },
  });

  return {
    id: "order",
    refusal: at.reading ? "being read" : undefined,
    choices: [
      ...ENDS.map((end) =>
        choice(end, at.order, (to) => turnTo(surface, to, at.by)),
      ),
      ...(surface === "feed"
        ? KEYS.map((key) =>
            choice(key, at.by, (to) => turnTo(surface, at.order, to)),
          )
        : []),
    ],
  };
}
