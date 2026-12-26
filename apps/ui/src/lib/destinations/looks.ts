import type { DestinationKind, RoutingTemplate } from "@notemap/client";

import type { IconName } from "$components/primitives/icon/Icon.svelte";

import { nameOf } from "./destinations";
import { placeOf } from "../templates/templates";

type Form = DestinationKind["form"];

/** How each form is drawn, and whether a delivery's pointer is a path whose last part names what it left. */
const FORMS: Readonly<Record<Form, { icon: IconName; byPath: boolean }>> = {
  folder: { icon: "folder", byPath: true },
  "remote-folder": { icon: "cloud", byPath: true },
  board: { icon: "grid", byPath: false },
  bookmarks: { icon: "link", byPath: false },
};

/** How a destination of one kind is drawn. */
export type Look = {
  readonly label: string;
  readonly unit: string;
  readonly icon: IconName;
  readonly byPath: boolean;
};

/**
 * Read off the kinds last cached. A kind they do not hold, or not yet, is
 * drawn by its name, as a thing, with the generic icon.
 */
export function lookOf(
  kinds: readonly DestinationKind[] | undefined,
  name: string | undefined,
): Look {
  const kind = kinds?.find((one) => one.name === name);
  if (kind === undefined) {
    return { label: name ?? "", unit: "thing", icon: "file", byPath: false };
  }
  // A cache outlives versions, and may hold a form a newer daemon wrote.
  const form = FORMS[kind.form] as (typeof FORMS)[Form] | undefined;
  return {
    label: kind.label,
    unit: kind.unit,
    ...(form ?? { icon: "file", byPath: false }),
  };
}

/** A template's icon: a note it appends to, or where it files. */
export function templateIcon(
  template: Pick<RoutingTemplate, "capability">,
  look: Look,
): IconName {
  return template.capability === "append" ? "file" : look.icon;
}

/** Where a template files, said under its name: "todo.md in Vault". */
export function whereOf(template: RoutingTemplate): string {
  const place = placeOf(template).replace(/,? ?asks each time$/, "");
  return place === "" || place === "—"
    ? nameOf(template.destination)
    : `${place} in ${nameOf(template.destination)}`;
}
