import type { IconName } from "$components/primitives/icon/Icon.svelte";
import type { CommandId } from "$lib/command/catalogue";

/** The icons of what may follow a route. */
export const AFTER: Partial<Record<CommandId, IconName>> = {
  process: "route",
  "save-template": "template",
  open: "file",
};
