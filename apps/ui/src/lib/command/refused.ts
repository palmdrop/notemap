import {
  attachmentCount,
  copyRefused,
  editRefused,
  wordsOf,
  type RefusedCapture,
} from "../capture/refused";
import { copyable } from "../input/clipboard";
import { excerptOf } from "../item/excerpt";
import { briefly } from "../time/stamp";

import type { Choice, Command } from "./command";

/** What a capture the pool refused is told apart by: its words, or how much it carries. */
function named(held: RefusedCapture): string {
  const count = attachmentCount(held);
  return (
    excerptOf(wordsOf(held)) ??
    (count === 1 ? "An attachment" : `${String(count)} attachments`)
  );
}

/** What becomes of one of the captures the pool refused. `ondelete` asks, on its own row. */
export function refusedCommands(
  refused: readonly RefusedCapture[],
  ondelete: (held: RefusedCapture) => void,
): readonly Command[] {
  const among = (
    offered: readonly RefusedCapture[],
    run: (held: RefusedCapture) => void | Promise<void>,
  ): readonly Choice[] =>
    offered.map((held) => ({
      key: held.id,
      label: named(held),
      said: briefly(held.at),
      run: () => run(held),
    }));

  return [
    {
      id: "copy-refused",
      choices: copyable()
        ? among(
            refused.filter((held) => wordsOf(held) !== ""),
            copyRefused,
          )
        : [],
    },
    { id: "edit-refused", choices: among(refused, editRefused) },
    { id: "delete-refused", alarm: true, choices: among(refused, ondelete) },
  ];
}
