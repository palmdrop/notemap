import type { Key, Order } from "@notemap/client";

import { replaceState } from "$app/navigation";
import { page } from "$app/state";

import { client } from "../client/client";
import { log } from "../log/log.svelte";

import {
  remember,
  rememberKey,
  withKey,
  withOrder,
  type Surface,
} from "./order";

/** Reads a surface from another end, or the feed by its other key, and remembers it. */
export function turnTo(surface: Surface, wanted: Order, by: Key): void {
  remember(surface, wanted);
  if (surface === "feed") {
    rememberKey(by);
    // The page's own address, resolved already.
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    replaceState(withKey(withOrder(page.url, wanted), by), {});
    void client.loadFeed(wanted, by);
    return;
  }
  // eslint-disable-next-line svelte/no-navigation-without-resolve
  replaceState(withOrder(page.url, wanted), {});

  if (surface === "queue") void client.loadQueue(wanted);
  else log.turn(wanted);
}
