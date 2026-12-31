import {
  endsRoute,
  failureOf,
  isRejection,
  isRetrying,
  type Action,
  type ActionsSince,
  type ManualMark,
} from "@notemap/client";

import type { Ending } from "../batch/batching";
import type { Firing } from "../routing/firings.svelte";
import type { Raised } from "../status/notices.svelte";
import {
  amendedKey,
  cancelledKey,
  keyFor,
  markPlace,
  reinstatedKey,
  withdrawnKey,
} from "../routing/routing";
import { MANUAL_UNDONE } from "../status/said";
import { saidAsNotice } from "./kinds";

function stringAt(
  detail: Record<string, unknown>,
  key: string,
): string | undefined {
  const held = detail[key];
  return typeof held === "string" ? held : undefined;
}

/**
 * The status line's few words: what happened, then why in the destination's
 * own words, or failing those, where. The code and the rest are the panel's.
 */
function headline(
  lead: string,
  said: string | undefined,
  at: string | undefined,
): { readonly what: string; readonly subject?: string } {
  if (said !== undefined) return { what: `${lead}: ${said}` };
  return at === undefined ? { what: lead } : { what: lead, subject: at };
}

/**
 * A delivery the destination turned down, and the item back in the queue:
 * "Rejected by Vault", with the destination's own words for why.
 */
export const REJECTED = "Rejected by";

/** One the pool gave up on after trying again. */
export const NOT_DELIVERED = "Not delivered to";

const failedKey = (record: string) => `failed:${record}`;
const abandonedKey = (id: string) => `abandoned:${id}`;

/** Whether a notice's key is that of this record's delivery failing or given up on. */
export function turnedDown(record: string, key: string | undefined): boolean {
  return key === failedKey(record) || key === abandonedKey(record);
}

/** A delivery that is over: turned down by the destination, or not delivered. */
function over(
  detail: Record<string, unknown>,
  at: string | undefined,
  told: string | undefined,
  code: string | undefined,
  record: string | undefined,
): { readonly what: string; readonly subject: string; readonly why?: string } {
  return {
    what: isRejection(detail) ? REJECTED : NOT_DELIVERED,
    subject: at ?? "the destination",
    ...joined([
      told ?? code,
      record === undefined ? undefined : "back in the queue",
    ]),
  };
}

function joined(parts: readonly (string | undefined)[]): { why?: string } {
  const kept = parts.filter((part) => part !== undefined);
  return kept.length === 0 ? {} : { why: kept.join(", ") };
}

/** What a Manual mark said, as an entry about one carries it: under `was` for what it said before. */
export function markOf(detail: Record<string, unknown>): ManualMark {
  const place = detail["place"];
  const note = stringAt(detail, "note");
  const held =
    typeof place === "object" && place !== null
      ? (place as Record<string, unknown>)
      : {};
  const destination = stringAt(held, "destination");
  const words = stringAt(held, "words");
  return {
    ...(destination !== undefined
      ? { place: { destination } }
      : words !== undefined
        ? { place: { words } }
        : {}),
    ...(note === undefined ? {} : { note }),
  };
}

function place(
  detail: Record<string, unknown>,
  nameOf: (destination: string) => string,
): string | undefined {
  const destination = stringAt(detail, "destination");
  return destination === undefined ? undefined : nameOf(destination);
}

/** A delivery the pool will attempt again is still pending, and can still be called off. */
function retried(kind: string, detail: Record<string, unknown>): boolean {
  return kind === "delivery-failed" && isRetrying(detail);
}

/** Whether the tag filed this, rather than a person taking the template themselves. */
function firedByTag(detail: Record<string, unknown>): boolean {
  return detail["firedByTag"] === true;
}

/**
 * One run of attempts at one record reads as one notice, the last word taking
 * the place of the ones before it.
 */
function runOf(record: string | undefined): { only?: string } {
  return record === undefined ? {} : { only: `delivery:${record}` };
}

/**
 * The record an entry is about, and how it ended where it ended one: what a
 * batch counts instead of saying each of its items.
 */
export function endingOf(
  action: Action,
): { readonly record: string; readonly ending?: Ending } | undefined {
  const detail = action.detail as Record<string, unknown>;
  const record = stringAt(detail, "record");
  if (record === undefined) return undefined;
  if (!endsRoute(action)) {
    return saidAsNotice(action.kind) ? { record } : undefined;
  }
  const ending: Ending =
    action.kind === "routed"
      ? "routed"
      : action.kind === "delivery-cancelled"
        ? "cancelled"
        : "failed";
  return { record, ending };
}

/**
 * What an entry in the log does to the routes in flight: a `template-fired`
 * opens one, and so does a `delivery-held`, a decision made by hand. An entry
 * that ends it closes it, and a failure the pool will try again marks it
 * retrying.
 */
export function firingOf(
  action: Action,
  said: {
    /** A destination's name, for a decision made by hand. */
    nameOf?: (destination: string) => string;
    /** A template's name where it is known, falling back to the one the entry carries. */
    templateOf?: (template: string) => string | undefined;
    /** Where the values a template was given put the item, where it asks for any. */
    whereOf?: (
      template: string,
      values: Readonly<Record<string, unknown>>,
    ) => string | undefined;
    about: (item: string) => string;
  },
):
  | { readonly opened: Firing }
  | { readonly closed: string }
  | { readonly retrying: string }
  | undefined {
  const detail = action.detail as Record<string, unknown>;
  const record = stringAt(detail, "record");
  if (record === undefined) return undefined;
  if (retried(action.kind, detail)) return { retrying: record };

  if (endsRoute(action)) return { closed: record };
  if (action.subject === undefined) return undefined;

  const template = stringAt(detail, "template");
  const until = stringAt(detail, "until");

  if (action.kind === "delivery-held") {
    const destination = stringAt(detail, "destination");
    return {
      opened: {
        record,
        item: action.subject,
        name:
          (template === undefined ? undefined : said.templateOf?.(template)) ??
          (destination === undefined
            ? undefined
            : said.nameOf?.(destination)) ??
          "a destination",
        ...(destination === undefined || said.nameOf === undefined
          ? {}
          : { to: said.nameOf(destination) }),
        href: said.about(action.subject),
        ...(until === undefined ? {} : { until: Date.parse(until) }),
      },
    };
  }
  if (action.kind !== "template-fired") return undefined;

  const values = detail["arguments"];
  const target = stringAt(detail, "destination");
  const where =
    template === undefined || typeof values !== "object" || values === null
      ? undefined
      : said.whereOf?.(template, values as Record<string, unknown>);
  return {
    opened: {
      record,
      item: action.subject,
      name:
        (template === undefined ? undefined : said.templateOf?.(template)) ??
        stringAt(detail, "name") ??
        "a template",
      ...(where === undefined ? {} : { where }),
      ...(target === undefined || said.nameOf === undefined
        ? {}
        : { to: said.nameOf(target) }),
      href: said.about(action.subject),
      ...(until === undefined ? {} : { until: Date.parse(until) }),
      ...(action.batch === undefined ? {} : { batch: action.batch }),
    },
  };
}

/**
 * What an entry in the log is worth saying in the status line, or nothing. The key
 * is the record rather than the entry: a delivery retried four times is one
 * thing that went wrong, and a landing this shell already reported is the same
 * fact arriving twice.
 */
export function noticeOf(
  action: Action,
  said: {
    nameOf: (destination: string) => string;
    /** A template's name where it is known, for the entries a fired one produces. */
    templateOf?: (template: string) => string | undefined;
    /** Where the whole of it can be read. */
    about: (item: string) => string;
  },
): Raised | undefined {
  if (!saidAsNotice(action.kind)) return undefined;

  const detail = action.detail as Record<string, unknown>;
  const record = stringAt(detail, "record");
  const named = place(detail, said.nameOf);
  const href =
    action.subject === undefined ? undefined : said.about(action.subject);
  const where = href === undefined ? {} : { href };

  const template = stringAt(detail, "template");
  const called =
    template === undefined ? undefined : (said.templateOf?.(template) ?? named);

  /** A route called off, said briefly: the firing it ends is closed beside it. */
  if (action.kind === "delivery-cancelled") {
    const gave = stringAt(detail, "tag");

    return {
      what:
        stringAt(detail, "target") === "user"
          ? MANUAL_UNDONE
          : "routing cancelled",
      ...(gave === undefined ? {} : { why: `${gave} taken back` }),
      ...where,
      ...(record === undefined ? {} : { key: cancelledKey(record) }),
    };
  }

  // Said where another device did it: the block it was done in already said so here.
  if (
    action.kind === "delivery-withdrawn" ||
    action.kind === "delivery-reinstated"
  ) {
    const tag = stringAt(detail, "tag");
    const back = action.kind === "delivery-reinstated";

    return {
      what: back ? "routing reinstated" : "routing withdrawn",
      ...(named === undefined ? {} : { subject: named }),
      ...(tag === undefined
        ? {}
        : { why: `${tag} ${back ? "put back" : "taken back"}` }),
      ...where,
      ...(record === undefined
        ? {}
        : { key: back ? reinstatedKey(record) : withdrawnKey(record) }),
    };
  }

  // Said where another device did it, as a withdrawal is.
  if (action.kind === "mark-amended") {
    const mark = markOf(detail);
    const now = markPlace(mark.place, said.nameOf);

    return {
      what: "manual amended",
      subject: now ?? "by hand",
      ...(mark.note === undefined ? {} : { why: mark.note }),
      ...where,
      ...(record === undefined ? {} : { key: amendedKey(record, mark) }),
    };
  }

  if (action.kind === "routed") {
    const pointer = stringAt(detail, "pointer");
    const fired = firedByTag(detail);

    return {
      ...(named === undefined
        ? { what: "marked processed" }
        : { what: "routed", subject: fired ? (called ?? named) : named }),
      ...(pointer === undefined ? {} : { why: pointer }),
      ...where,
      ...(record === undefined ? {} : { key: keyFor(record) }),
    };
  }

  const at = firedByTag(detail) ? (called ?? named) : named;
  const { code, said: told } = failureOf(detail);

  /**
   * A failure the pool will try again is not over, so it is not said as one:
   * `retrying`, and no accent. Any other ends the route, and the reservation
   * with it, so the item is back in the queue.
   */
  if (action.kind === "delivery-failed") {
    const again = retried(action.kind, detail);
    if (!again) {
      return {
        ...over(detail, at, told, code, record),
        ...where,
        alarm: true,
        ...(record === undefined ? {} : { strip: true }),
        ...runOf(record),
        ...(record === undefined ? {} : { key: failedKey(record) }),
      };
    }
    return {
      ...headline("retrying", told, at),
      ...joined([at, code]),
      ...where,
      ...(again ? {} : { alarm: true }),
      ...(again || record === undefined ? {} : { strip: true }),
      ...runOf(record),
      ...(record === undefined ? {} : { key: failedKey(record) }),
    };
  }

  /**
   * Giving up on a delivery removes its reservation, so the item is work again.
   * That is the half of this a person cannot see anywhere else: the row came
   * back on its own and nothing else would say why. It takes the place of the
   * failure it ends, so it carries that failure's reason as well.
   */
  if (action.kind === "work-abandoned") {
    const work = stringAt(detail, "work") ?? "work";
    return {
      ...(record === undefined
        ? { ...headline(`${work} failed`, told, at), ...joined([at, code]) }
        : over(detail, at, told, code, record)),
      ...where,
      alarm: true,
      ...(record === undefined ? {} : { strip: true }),
      ...runOf(record),
      key: abandonedKey(record ?? action.id),
    };
  }

  return {
    ...headline(
      `${stringAt(detail, "work") ?? "work"} failed`,
      told,
      undefined,
    ),
    ...joined([code]),
    ...where,
    alarm: true,
    key: `work:${action.id}`,
  };
}

/**
 * What arrived from elsewhere in one read, said once however much it was: a
 * relay draining forty captures is one thing that happened. One is named, and
 * leads to itself; several are counted, and lead to the feed they landed on.
 */
export function arrivalOf(
  since: Pick<ActionsSince, "actions" | "arrived">,
  said: {
    /** The one capture as a person recognises it, where its copy came in time. */
    described?: string;
    about: (item: string) => string;
    feed: string;
  },
): Raised | undefined {
  const [first, ...rest] = since.arrived;
  if (first === undefined) return undefined;

  if (rest.length > 0) {
    return {
      what: `${String(since.arrived.length)} captured`,
      href: said.feed,
      only: "arrived",
    };
  }

  const revision = since.actions.some(
    (action) =>
      action.kind === "revised" &&
      stringAt(action.detail as Record<string, unknown>, "revision") === first,
  );

  return {
    what: revision ? "revised" : "captured",
    ...(said.described === undefined ? {} : { about: said.described }),
    href: said.about(first),
    only: "arrived",
  };
}
