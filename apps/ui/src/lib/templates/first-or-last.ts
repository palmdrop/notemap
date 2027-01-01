import type { Capability, RoutingTemplate } from "@notemap/client";
import { placeOf } from "@notemap/output-markdown/naming";

import { fieldsOf, impliedOf } from "../destinations/schema-form";
import { readingOf } from "../routing/routing";
import {
  FIRST_OR_LAST,
  isFirstOrLast,
  PLACE_FIELD,
  saysFirstOrLast,
} from "../routing/vocabulary";

/**
 * Whether a template's appends land first or last, where it may append at all.
 * Nothing where it asks each time, which is said with what else it asks, and
 * nothing where its place names a folder, since that only ever makes a new
 * note. A place naming a note may append or make it, as the destination stands
 * at delivery, and one asked each time may be either, so both are said.
 */
export function firstOrLastOf(
  template: Pick<RoutingTemplate, "arguments" | "asked">,
  capability: Capability | undefined,
): string | undefined {
  const asked = template.asked ?? {};
  if (Object.hasOwn(asked, FIRST_OR_LAST)) return undefined;

  const held = template.arguments[FIRST_OR_LAST];
  const field = fieldsOf(capability?.argumentsSchema).find(isFirstOrLast);
  const value = saysFirstOrLast(FIRST_OR_LAST, held)
    ? String(held)
    : field && impliedOf(field);
  if (value === undefined) return undefined;

  const whole =
    capability === undefined ? PLACE_FIELD : readingOf(capability)?.whole;
  if (whole === undefined || Object.hasOwn(asked, whole)) return value;
  const path = template.arguments[whole];
  return placeOf(typeof path === "string" ? path : "").filename === undefined
    ? undefined
    : value;
}
