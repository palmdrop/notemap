import type {
  Capability,
  ManualMark,
  RoutingRecord,
  RoutingSummary,
} from "@notemap/client";

import { OWN_ARGUMENTS } from "../templates/arguments";
import { PLACE_FIELD, saysFirstOrLast, SHAPE_FIELD } from "./vocabulary";
import {
  fieldsOf,
  type Field,
  type PathRole,
} from "../destinations/schema-form";

/**
 * The last segment of a place, prefixed `…/` where more remains before it: a
 * row's line stays one line long whatever the path's depth, and the elided
 * head is still in the element's own `title`. A place ending in `/` names a
 * folder, and keeps the folder rather than the nothing after it.
 */
export function placeShort(place: string): string {
  const folder = place.endsWith("/");
  const held = folder ? place.slice(0, -1) : place;
  const at = held.lastIndexOf("/");
  if (at < 0) return place;
  return `…/${held.slice(at + 1)}${folder ? "/" : ""}`;
}

/**
 * How a capability's arguments read, from its schema. An inheriting field is a
 * destination setting taken for one delivery — how a note is written rather
 * than where it went — so it is never part of the place. A capability with a
 * path field hands back a pointer that is a path too; any other pointer is a
 * handle the destination minted, and the place its decision named says more.
 */
export type Reading = {
  readonly settings: readonly string[];
  readonly pathed: boolean;
  /** The one field holding the whole path. */
  readonly whole?: string;
  /** Where the path is split across a folders field and the leaf completing it. */
  readonly split?: Split;
};

export type Split = { readonly folders: string; readonly leaf?: string };

export function readingOf(
  capability: Capability | undefined,
): Reading | undefined {
  if (capability === undefined) return undefined;
  const fields = fieldsOf(capability.argumentsSchema);
  const path = pathOf(fields);
  return {
    settings: fields
      .filter((field) => field.inherits)
      .map((field) => field.name),
    pathed: path !== undefined,
    ...path,
  };
}

/**
 * Two fields of one role, a whole path beside a split one, or a leaf with no
 * folders to complete say nothing a place could be composed from, and mark no
 * path at all — as core reads them.
 */
function pathOf(
  fields: readonly Field[],
): Pick<Reading, "whole" | "split"> | undefined {
  const named = (role: PathRole) =>
    fields.filter((field) => field.path === role).map((field) => field.name);
  const [whole, ...moreWhole] = named(true);
  const [folders, ...moreFolders] = named("folders");
  const [leaf, ...moreLeaves] = named("leaf");
  if (moreWhole.length + moreFolders.length + moreLeaves.length > 0) {
    return undefined;
  }

  if (whole !== undefined) {
    return folders === undefined && leaf === undefined ? { whole } : undefined;
  }
  if (folders === undefined) return undefined;
  return { split: leaf === undefined ? { folders } : { folders, leaf } };
}

/** A place as a line draws it, and the whole of it in `title`. */
export type Placed = { readonly place: string; readonly title: string };

/**
 * What one record says on a row: where it went, and the place it landed, its
 * path cut to the last segment so the line never wraps a long one. The
 * capability is the adapter's vocabulary rather than a person's, and a record
 * that is not pending was delivered — so the words those two spent are the
 * words the place needed. Marking processed is routing whose destination is the
 * person, so it reads as one, named by where it went, and Manual where that is
 * by hand.
 */
export type Went = Partial<Placed> & {
  readonly name: string;
  readonly pending?: true;
  /** What the person wrote about a decision made by hand. */
  readonly note?: string;
};

export function wentTo(
  record: RoutingRecord,
  nameOf: (destination: string) => string,
  called?: Namer,
  reading?: Reading | "asking",
): Went {
  if (record.target.kind !== "destination") {
    const note = record.target.note;
    return {
      name: markPlace(record.target.place, nameOf) ?? "Manual",
      ...(note === undefined ? {} : { note }),
    };
  }

  const place = placeIn(record, called, reading);

  return {
    name: nameOf(record.target.destination),
    ...place,
    ...(record.state === "pending" ? { pending: true } : {}),
  };
}

/** The names of where a summary says an item went, in order. */
export function wentWhere(
  summary: RoutingSummary,
  nameOf: (destination: string) => string,
): readonly string[] {
  return summary.to.map((went) =>
    went.destination === undefined ? "Manual" : nameOf(went.destination),
  );
}

/**
 * What an argument set says about where, without knowing the capability: every
 * string it holds, in the order the destination declared them. A board column,
 * a mailbox or a capability nobody has written yet reads as well as a path
 * does, which is what keeps this from being a table of field names.
 *
 * Notemap's own arguments are left out, and so are the `settings` a schema
 * marks as inheriting, and first or last: each is about how a note gets
 * somewhere rather than the somewhere, and `research/2026.md, none` reads as
 * though the note went to two places. A path split across folders and a leaf
 * reads as the one path it is.
 */
export function placeNamed(
  args: Readonly<Record<string, unknown>>,
  called?: Namer,
  reading?: Reading,
): string | undefined {
  return placedBy(args, called, reading)?.title;
}

/**
 * The place an argument set names: its path first, whatever order the arguments
 * were stored in, and cut before anything is joined to it, since a heading or a
 * channel's name may hold a `/` that separates nothing. With no reading to say
 * which field is the path, it is the one a file destination names its place by.
 */
function placedBy(
  args: Readonly<Record<string, unknown>>,
  called?: Namer,
  reading?: Reading,
): Placed | undefined {
  const settings = reading?.settings ?? [];
  const whole = reading === undefined ? PLACE_FIELD : reading.whole;
  const split = reading?.split;
  const path = split === undefined ? undefined : joined(args, split, called);
  const inPath = (name: string) =>
    split !== undefined && (name === split.folders || name === split.leaf);

  let pathSaid = false;
  const parts = Object.entries(args)
    .filter(([name]) => !OWN_ARGUMENTS.includes(name) && name !== SHAPE_FIELD)
    .filter(([name]) => !settings.includes(name))
    .filter(([name, value]) => !saysFirstOrLast(name, value))
    .flatMap(([name, value]): { said: string; path: boolean }[] => {
      if (inPath(name)) {
        if (pathSaid || path === undefined) return [];
        pathSaid = true;
        return [{ said: path, path: true }];
      }
      const known = typeof value === "string" ? fixed(value) : undefined;
      return known === undefined || known === ""
        ? []
        : [
            {
              said: called?.(name, known) ?? known,
              path: name === whole,
            },
          ];
    })
    .sort((one, other) => Number(other.path) - Number(one.path));

  if (parts.length === 0) return undefined;
  return {
    place: parts
      .map(({ said, path }) => (path ? placeShort(said) : said))
      .join(", "),
    title: parts.map(({ said }) => said).join(", "),
  };
}

/**
 * A value still to be filled from the item, `research/{{item}}.md`: what it
 * will be is not known until the route, so a place says only the folders
 * fixed before it, `research/`, and nothing where none are.
 */
function fixed(value: string): string | undefined {
  const at = value.indexOf("{{");
  if (at === -1) return value;
  const folder = value.lastIndexOf("/", at);
  return folder <= 0 ? undefined : value.slice(0, folder + 1);
}

/** A folders field with no leaf names the folder, and ends in `/` to say so. */
function joined(
  args: Readonly<Record<string, unknown>>,
  split: Split,
  called?: Namer,
): string | undefined {
  const part = (field: string | undefined) => {
    const value = field === undefined ? undefined : args[field];
    const known = typeof value === "string" ? fixed(value) : undefined;
    return field === undefined || known === undefined || known === ""
      ? undefined
      : (called?.(field, known) ?? known);
  };

  const folders = part(split.folders)?.replace(/\/+$/, "");
  const leaf = part(split.leaf);
  if (folders === undefined || folders === "") return leaf;
  return `${folders}/${leaf ?? ""}`;
}

/**
 * What a value is called, where anything knows. A field whose value is a handle
 * nobody wrote — an are.na channel id — reads as the name it stands for, and
 * everything else reads as itself. Passed in rather than looked up here: this
 * module is what a row says about a record, and knowing where names come from
 * is somebody else's business.
 */
export type Namer = (field: string, value: string) => string | undefined;

/**
 * Where a delivery put a copy, in the words a person could go and look with:
 * the pointer the destination handed back where it is a path, or else the
 * place the decision named. Nothing while the capability is still `asking`,
 * so a line does not say a handle or a setting and then take it back. Where it
 * could not be read at all, the pointer wins, as it did before anything could
 * tell a path from a handle.
 */
export function placeIn(
  record: RoutingRecord,
  called?: Namer,
  reading?: Reading | "asking",
): Placed | undefined {
  if (record.target.kind !== "destination" || reading === "asking") {
    return undefined;
  }

  const { pointer } = record;
  const named = placedBy(record.target.arguments, called, reading);
  if (reading === undefined || reading.pathed) {
    return pointer === undefined
      ? named
      : { place: placeShort(pointer), title: pointer };
  }
  return (
    named ??
    (pointer === undefined ? undefined : { place: pointer, title: pointer })
  );
}

/**
 * One decision, however many ways the shell comes to hear of it: from the
 * gesture that made it, and from the log a poll later.
 */
export function keyFor(record: string): string {
  return `record:${record}`;
}

/** A decision taken back, said once whichever of the shell or the log says it first. */
export function cancelledKey(record: string): string {
  return `cancelled:${record}`;
}

/** Withdrawing and reinstating are said by the block they were done in, and the log's echo is not news. */
export function withdrawnKey(record: string): string {
  return `withdrawn:${record}`;
}

export function reinstatedKey(record: string): string {
  return `reinstated:${record}`;
}

/** One amend of a mark, keyed by what it says now, so the log's echo of it is not news. */
export function amendedKey(record: string, mark: ManualMark): string {
  return `amended:${record}:${JSON.stringify([mark.place ?? null, mark.note ?? null])}`;
}

/** Where a Manual mark says it went, or nothing for one by hand. */
export function markPlace(
  place: ManualMark["place"],
  nameOf: (destination: string) => string,
): string | undefined {
  if (place === undefined) return undefined;
  return "destination" in place ? nameOf(place.destination) : place.words;
}

/** An item discarded, which an `undo` would put back. */
export function discardedKey(item: string): string {
  return `discarded:${item}`;
}
