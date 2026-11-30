import { Refused, type Client, type Unfurl } from "@notemap/client";

import { client } from "$lib/client";

/** Refused for what the link is, which asking again will not change. */
export function refusedLink(error: unknown): boolean {
  return (
    error instanceof Refused &&
    (error.code === "address-refused" || error.code === "bad-url")
  );
}

/**
 * One request per link for as long as the page holds this client, however many
 * rows draw it — a link refused for what it is included. What was never asked,
 * the pool setting being off, and what failed for any other reason are
 * forgotten, so the next draw asks again.
 */
const asked = new WeakMap<Client, Map<string, Promise<Unfurl | undefined>>>();

/** What was answered, kept so a block drawn again starts from it rather than asking. */
export type Answered = Unfurl | "refused";
const answered = new WeakMap<Client, Map<string, Answered>>();

function heldFor<T>(by: WeakMap<Client, Map<string, T>>): Map<string, T> {
  let held = by.get(client);
  if (held === undefined) {
    held = new Map();
    by.set(client, held);
  }
  return held;
}

/** An answer already in hand for this link, without waiting a turn for it. */
export function unfurledNow(url: string): Answered | undefined {
  return answered.get(client)?.get(url);
}

export function unfurled(url: string): Promise<Unfurl | undefined> {
  const held = heldFor(asked);
  const reading = held.get(url);
  if (reading !== undefined) return reading;

  const answer = client.unfurl(url);
  held.set(url, answer);
  answer.then(
    (unfurl) => {
      if (unfurl === undefined) held.delete(url);
      else heldFor(answered).set(url, unfurl);
    },
    (error: unknown) => {
      if (refusedLink(error)) heldFor(answered).set(url, "refused");
      else held.delete(url);
    },
  );
  return answer;
}
