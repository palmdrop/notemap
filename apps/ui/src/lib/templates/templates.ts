import type { RoutingTemplate } from "@notemap/client";

import { client } from "../client/client";
import { placeNamed, type Namer, type Reading } from "../routing/routing";

/**
 * What a template says about where it files, in its own words — patterns and
 * all. Never expanded here: what a pattern comes out as is the pool's to say,
 * and a second expander on this side is the drift ADR 35 refused.
 *
 * Read off the arguments rather than off the capability, on the terms a routing
 * record's place is already read: this page draws from pool state and has asked
 * no destination what its fields mean, and a destination that files to
 * something other than a path has a place worth drawing too.
 */
export function placeOf(
  template: RoutingTemplate,
  called?: Namer,
  reading?: Reading,
): string {
  const asked = template.asked ?? {};
  const fixed = Object.fromEntries(
    Object.entries(template.arguments).filter(([field]) => !(field in asked)),
  );
  const asks = Object.keys(asked).length === 0 ? undefined : "asks each time";
  const place = placeNamed(fixed, called, reading);
  return [place, asks].filter((one) => one !== undefined).join(", ") || "—";
}

/**
 * A template's name as it stands, for somewhere no component is reading. On
 * `nameOf`'s terms for a destination: an id says nothing a person can read, and
 * one that was never loaded is unnamed rather than shown.
 */
export function nameOf(id: string): string {
  return heldName(id) ?? "a template";
}

/** A template's name where this shell holds the template, and nothing where it does not. */
export function heldName(id: string): string | undefined {
  return client.templates.held.find((one) => one.id === id)?.name;
}

/** The templates whose trigger tag is this tag, if any: what marks one in a chooser. */
export function triggeredBy(tag: string): RoutingTemplate | undefined {
  return client.templates.held.find((one) => one.triggerTag === tag);
}

/**
 * The tags a chooser offers, with every trigger tag among them. What is *in
 * use* is what the pool has seen on an item, and a tag that has never filed
 * anything has never been seen — so a template set up this morning could only
 * be fired by typing its tag exactly right, which is the one time nobody knows
 * it. A declared trigger tag is offerable the moment it is declared, after
 * everything in use: nothing has used it, so it ranks below what has.
 */
export function offerable(
  inUse: readonly string[],
  templates: readonly RoutingTemplate[],
): readonly string[] {
  const declared = templates.flatMap((one) =>
    one.triggerTag === undefined || inUse.includes(one.triggerTag)
      ? []
      : [one.triggerTag],
  );

  return [...inUse, ...declared];
}
