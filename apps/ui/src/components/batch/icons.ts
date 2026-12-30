import type { IconName } from "$components/primitives/icon/Icon.svelte";
import type { CommandId } from "$lib/command/catalogue";

export const BATCH_ICONS: Partial<Record<CommandId, IconName>> = {
  discard: "trash",
  undiscard: "undo",
  tag: "tag",
  manual: "check",
  process: "route",
};
