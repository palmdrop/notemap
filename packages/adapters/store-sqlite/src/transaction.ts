import type { PoolTx } from "@notemap/core";

import type { PoolWrites, Writing } from "#sql/context";

import { assetWrites } from "./assets/writes";
import type { Fence } from "./database/write-lock";
import { destinationWrites } from "./destinations/writes";
import { itemWrites } from "./items/writes";
import { jobWrites } from "./jobs/writes";
import { logWrites } from "./log/log";
import { routingWrites } from "./routing/writes";
import { settingWrites } from "./settings/settings";
import { tagWrites } from "./tags/writes";
import { templateWrites } from "./templates/writes";

function poolWrites(writing: Writing): PoolWrites {
  return {
    ...itemWrites(writing),
    ...tagWrites(writing),
    ...routingWrites(writing),
    ...templateWrites(writing),
    ...destinationWrites(writing),
    ...settingWrites(writing),
    ...assetWrites(writing),
    ...logWrites(writing),
    ...jobWrites(writing),
  };
}

type Method = (...args: never[]) => Promise<unknown>;

/** Each method consults the fence first, so a handle outliving its transaction refuses rather than writes. */
function guarded<T extends Record<keyof T, Method>>(
  fence: Fence,
  methods: T,
): T {
  return Object.fromEntries(
    Object.entries<Method>(methods).map(([name, method]) => [
      name,
      async (...args: never[]) => {
        fence.check();
        return method(...args);
      },
    ]),
  ) as T;
}

/** The writes are built once; the handle per transaction, because each consults its own fence. */
export function transactions(writing: Writing): (fence: Fence) => PoolTx {
  const handle: PoolTx = { ...writing.reads, ...poolWrites(writing) };
  return (fence) => guarded(fence, handle);
}
