import type { PoolReads } from "@notemap/core";

import type { Statements } from "#sql/statements";

import { assetReads } from "./assets/reads";
import { destinationReads } from "./destinations/reads";
import { itemReads } from "./items/reads";
import { logReads } from "./log/log";
import { rememberedReads } from "./routing/remembered";
import { routingReads } from "./routing/reads";
import { settingReads } from "./settings/settings";
import { tagReads } from "./tags/reads";
import { templateReads } from "./templates/reads";

/** Every read, on one connection: the reader's outside a transaction, the writer's inside one. */
export function poolReads(db: Statements): PoolReads {
  return {
    ...itemReads(db),
    ...tagReads(db),
    ...routingReads(db),
    ...rememberedReads(db),
    ...templateReads(db),
    ...destinationReads(db),
    ...settingReads(db),
    ...assetReads(db),
    ...logReads(db),
  };
}
