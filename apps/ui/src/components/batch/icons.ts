import type { IconName } from "$components/primitives/icon/Icon.svelte";
import type { CommandId } from "$lib/command/catalogue";

/** What each of a batch's deeds is drawn with, in the head and in the phone's bar. */
export const BATCH_ICONS: Partial<Record<CommandId, IconName>> = {
  discard: "trash",
  undiscard: "undo",
  tag: "tag",
  manual: "check",
  process: "route",
};
