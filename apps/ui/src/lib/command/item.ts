import { saidBy, type Item } from "@notemap/client";

import { logHref } from "$components/log/href";

import { client } from "../client/client";
import { copyable } from "../input/clipboard";
import { aboutItem } from "../item/excerpt";
import { editable } from "../item/lineage";
import { links } from "../item/markdown";
import { notices } from "../status/notices.svelte";
import { DISCARD, MANUAL, refusalFor } from "../routing/processing";
import { discard } from "../routing/quick";
import { quick } from "../routing/quicking.svelte";
import { discardedKey } from "../routing/routing";

import type { Command } from "./command";

/**
 * What a surface hands `commandsFor` beyond the item itself. `address` is
 * where this item is read, absent on the surface that already is it; `tag`
 * is `Row`'s own exported `+`, absent where nothing on this surface draws
 * one. `manual` is the surface's own way to Manual; absent, the sheet.
 */
export type Surroundings = {
  readonly address?: string;
  readonly offline?: boolean;
  readonly onprocess: () => void;
  readonly onedit: () => void;
  readonly tag?: () => void;
  readonly manual?: () => void;
  /** The surface edits a sealed item by revising it: the item's own and the feed, never the queue. */
  readonly revises?: boolean;
};

/**
 * The one action whose result is nowhere on the screen: everything else here
 * either changes the row or takes you somewhere. So every outcome speaks in
 * the status line, naming what it took rather than saying *copied* into the air.
 */
export async function copy(item: Item): Promise<void> {
  const about = aboutItem(item);
  try {
    await navigator.clipboard.writeText(client.says(item));
    notices.raise({ what: "copied", about, kept: false });
  } catch (error) {
    notices.raise({ what: saidBy(error), about, alarm: true });
  }
}

/**
 * Not processing: this puts the item back rather than sending it away. The
 * row updating is what says it worked, so only the failure has to speak, and
 * has to speak in the status line — a key that took it may leave no row on screen.
 */
function undiscard(item: Item): void {
  void client
    .unarchive(item.id)
    .then(() => notices.settled(discardedKey(item.id)))
    .catch((error: unknown) => {
      notices.raise({
        what: saidBy(error),
        about: aboutItem(item),
        alarm: true,
      });
    });
}

/**
 * Every command an item offers: the quick tier that needs no destination, and
 * working with the item beside it. Pure — closing over nothing but what it is
 * given — so a surface can ask what a person could do right now without
 * taking anything, and a bar can draw the answer rather than rewire it.
 */
export function commandsFor(item: Item, at: Surroundings): readonly Command[] {
  const offline = at.offline ?? false;
  const holds = client.says(item);

  const commands: Command[] = [
    // Never disabled: what a decision needs of the pool is that surface's to
    // say, not this row's.
    {
      id: "process",
      label: "Route",
      primary: true,
      run: at.onprocess,
    },
    {
      id: MANUAL,
      label: "Manual",
      refusal: refusalFor(MANUAL, item, offline),
      run: at.manual ?? (() => quick.manual(item.id)),
    },
    {
      id: DISCARD,
      label: "Discard",
      alarm: true,
      refusal: refusalFor(DISCARD, item, offline),
      run: () => discard(item),
    },
  ];

  if (item.archived !== undefined) {
    commands.push({
      id: "undiscard",
      label: "Undiscard",
      run: () => undiscard(item),
    });
  }

  // A routed item is sealed: editing it makes a revision, a capture of its own,
  // and what was routed stays as it was. A discarded one is undiscarded first.
  if (editable(item) || (at.revises === true && item.archived === undefined)) {
    commands.push({ id: "edit", label: "Edit", run: at.onedit });
  }

  // Offered only where the browser has a clipboard to give, and only where
  // there is something for it to take: a picture with no caption says
  // nothing, and copying it would put an empty string on the clipboard and
  // then claim in the status line to have taken something.
  if (copyable() && holds !== "") {
    commands.push({
      id: "copy",
      label: "Copy",
      run: () => void copy(item),
    });
  }

  const link = links(holds)[0];
  if (link !== undefined) {
    commands.push({
      id: "follow",
      label: "Follow link",
      run: () => void window.open(link, "_blank", "noopener,noreferrer"),
    });
  }

  // Somewhere to go rather than something to do, and last, so the gesture
  // that selects a row in place is never the one that leaves it. Where this
  // item is already open, the way there is its own history instead.
  commands.push(
    at.address === undefined
      ? {
          id: "open",
          label: "History",
          href: logHref(undefined, { item: item.id }),
        }
      : { id: "open", label: "Open", href: at.address },
  );

  if (at.tag !== undefined) {
    commands.push({ id: "tag", label: "Tag", run: at.tag });
  }

  return commands;
}

/**
 * What an item offers while it is being edited: its tags, and nothing that
 * decides it. The edit's own foot is where the rest of its actions stood.
 */
export function whileEditing(commands: readonly Command[]): readonly Command[] {
  return commands.filter((command) => command.id === "tag");
}
