import type { BatchAction, Item } from "@notemap/client";

import { saidFor } from "../templates/asked";
import { asking, counted } from "./batching";
import { client } from "../client/client";
import type { Marking } from "./marking.svelte";
import { notices } from "../status/notices.svelte";
import { triggeredBy } from "../templates/templates";

type Asked = {
  readonly action: BatchAction;
  readonly items: readonly string[];
  readonly question: string;
  readonly by?: { readonly name: string; readonly where?: string };
  readonly notes: readonly string[];
};

/**
 * What a surface's marked rows are given. What processes them — a discard, a
 * tag that applies a template — is asked about first; the rest is sent at
 * once, being undone the same way it was done. `taking` is told which rows a
 * batch that was asked about is about to take, as it is sent.
 */
export function batched(
  marking: Marking,
  rows: () => readonly Item[],
  taking?: (items: readonly string[]) => void,
) {
  // Raw, because what it holds is handed to the outbox, which copies it, and a
  // proxy cannot be copied.
  let asked = $state.raw<Asked | undefined>(undefined);

  async function send(
    items: readonly string[],
    action: BatchAction,
  ): Promise<void> {
    try {
      await client.batch(items, action);
    } catch {
      notices.raise({ what: "could not keep the batch", alarm: true });
    }
  }

  return {
    get asked(): Asked | undefined {
      return asked;
    },

    do(action: BatchAction): void {
      const marked = rows().filter((row) => marking.has(row.id));
      if (marked.length === 0) return;
      const items = marked.map((row) => row.id);

      const template =
        action.kind === "tag" ? triggeredBy(action.tag) : undefined;
      if (action.kind === "mark") {
        // The sheet it was said in is what asked; the rows it marks are done.
        marking.clear();
        taking?.(items);
        void send(items, action);
        return;
      }
      if (action.kind !== "archive" && template === undefined) {
        void send(items, action);
        return;
      }

      const where =
        action.kind === "tag"
          ? saidFor(action.tag, action.arguments)
          : undefined;
      asked = {
        action,
        items,
        ...asking(
          counted(marked, action, template?.id),
          action,
          template?.name,
          where,
        ),
      };
    },

    async answer(go: boolean): Promise<void> {
      const sending = asked;
      asked = undefined;
      if (!go || sending === undefined) return;

      marking.clear();
      taking?.(sending.items);
      await send(sending.items, sending.action);
    },
  };
}
