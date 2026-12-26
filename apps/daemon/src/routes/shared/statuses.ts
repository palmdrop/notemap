import type {
  AmendMarkRefusal,
  ArchiveRefusal,
  AssetRefusal,
  AssetStoreRefusal,
  CancelRefusal,
  LocateRefusal,
  ReinstateRefusal,
  WithdrawRefusal,
  CaptureRefusal,
  DeliveryRefusal,
  DestinationDeletionRefusal,
  DestinationRefusal,
  EditRefusal,
  OutputRefusal,
  PoolSettingRefusal,
  RetireRefusal,
  RoutingRefusal,
  RoutingTemplateRefusal,
  TaggingRefusal,
  TemplateResolveRefusal,
  TemplateRoutingRefusal,
  UntaggingRefusal,
} from "@notemap/core";

import type { AccountRefusal } from "../../accounts";
import type { UnfurlRefusal } from "../../unfurl";
import type { DaemonRefusal, ErrorBody } from "../../types";

export type StatusMap = Readonly<Record<string, number>>;

/** `409` is a conflict with what the pool holds; `422` is anything else it declined. */
export const CAPTURE_STATUS = {
  "capture-id-conflict": 409,
  "source-item-changed": 409,
  "source-item-diverged": 409,
  "continues-not-head": 409,
  "unknown-payload-type": 422,
  "payload-invalid": 422,
  "unknown-asset": 422,
} as const satisfies Record<CaptureRefusal["kind"], number>;

/** Anything wrong with the request body itself. */
export const BODY_STATUS = {
  "malformed-json": 400,
  "malformed-envelope": 400,
  "unsupported-media-type": 415,
  "body-too-large": 413,
} as const;

/**
 * What the daemon itself refuses about an upload. `413`, here and for a JSON
 * body over its cap, is the one status outside the rule the rest of the table
 * follows, and deliberately: a size limit is a fact the transport layer already
 * acts on, and hiding it inside a `422` costs a client the chance to stop early.
 */
export const UPLOAD_STATUS = {
  "missing-filename": 422,
  "bad-digest": 422,
  "digest-mismatch": 422,
  "asset-too-large": 413,
} as const;

/** Reading an asset. Both are `404`, distinguished by code: a read never rehashes, so drift cannot arise. */
export const ASSET_STATUS = {
  "no-such-asset": 404,
  "blob-missing": 404,
} as const satisfies Record<AssetRefusal["kind"], number>;

/**
 * `409` by the rule: the id is a conflict with something the pool already
 * holds. `503` because the pool did not say no: a client reads a `5xx` as
 * unanswered, and sends the bytes again.
 */
export const ASSET_STORE_STATUS = {
  "asset-id-conflict": 409,
  "blob-reclaimed": 503,
} as const satisfies Record<AssetStoreRefusal["kind"], number>;

/** `item-purged` is part of the refusal a client parses; purge is not built. */
export const ARCHIVE_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "already-archived": 409,
  "not-archived": 409,
} as const satisfies Record<ArchiveRefusal["kind"], number>;

/**
 * Both halves absorb a call for what the item already says, so nothing else
 * declines about the tag itself. `trigger-refused` is `422` by the table's own
 * rule — the request was understood and declined — and the conflict it reports
 * is with the template rather than with anything the caller sent.
 */
export const TAG_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "tag-invalid": 422,
  "trigger-refused": 422,
} as const satisfies Record<TaggingRefusal["kind"], number>;

/**
 * Untagging fires nothing, so `trigger-refused` cannot arise on that half and
 * is not offered as if it could. It raises the one thing tagging cannot:
 * `trigger-tag-held`, `409`, where the tag filed the item and what it filed
 * still stands. That is a conflict with the item's state rather than with what
 * was sent, and cancelling the record is the way through it.
 */
export const UNTAG_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "tag-invalid": 422,
  "trigger-tag-held": 409,
} as const satisfies Record<UntaggingRefusal["kind"], number>;

/**
 * `source-item-changed` is `409` on capture's terms: the envelope's identity
 * names an item the pool already holds and did not revise from this one.
 * `not-head` is `409` too, the item having moved on since the caller read it.
 * The rest are `422`, the request having been understood and declined.
 */
export const EDIT_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "source-item-changed": 409,
  "not-head": 409,
  "payload-invalid": 422,
  "payload-type-changed": 422,
  "unknown-asset": 422,
} as const satisfies Record<EditRefusal["kind"], number>;

export const ROUTING_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "unknown-destination": 422,
  "destination-retired": 409,
  "already-marked": 409,
} as const satisfies Record<RoutingRefusal["kind"], number>;

/**
 * Routing to a destination. Everything the pool understood and declined is
 * `422`. `unreachable` is a destination that could not say what it accepts; one
 * that cannot be reached to deliver answers `200` with a pending record.
 */
export const DELIVERY_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "unknown-destination": 422,
  "capability-undeclared": 422,
  "payload-type-unsupported": 422,
  "arguments-invalid": 422,
  "content-invalid": 422,
  "unknown-payload-type": 422,
  unreachable: 422,
  "destination-retired": 409,
  "destination-unusable": 409,
} as const satisfies Record<DeliveryRefusal["kind"], number>;

/** `404` is the id itself; `422` is what it was asked to hold. */
export const DESTINATION_STATUS = {
  "unknown-destination": 404,
  "unknown-destination-kind": 422,
  "invalid-destination-settings": 422,
} as const satisfies Record<DestinationRefusal["kind"], number>;

/** Retirement carries the instant it happened, which a second one would overwrite. */
export const RETIRE_STATUS = {
  "unknown-destination": 404,
  "already-retired": 409,
  "not-retired": 409,
} as const satisfies Record<RetireRefusal["kind"], number>;

/** `409` names retirement as what to do instead of deleting. */
export const DESTINATION_DELETION_STATUS = {
  "unknown-destination": 404,
  "destination-in-use": 409,
} as const satisfies Record<DestinationDeletionRefusal["kind"], number>;

/** `404` is the name itself; `422` is what it was asked to hold. */
export const POOL_SETTING_STATUS = {
  "unknown-pool-setting": 404,
  "pool-setting-invalid": 422,
} as const satisfies Record<PoolSettingRefusal["kind"], number>;

/**
 * Asking what a link points at. `422` is a request that is wrong on its face —
 * an address that is not `http` or `https`, or one the guard will not fetch;
 * `409` is the pool setting being off, which the caller can read. A target
 * that could not be read is none of these: it answers `200`, unreached.
 */
export const UNFURL_STATUS = {
  "bad-url": 422,
  "address-refused": 422,
  "unfurl-off": 409,
} as const satisfies Record<RouteUnfurlRefusal["kind"], number>;

export type RouteUnfurlRefusal =
  UnfurlRefusal | { readonly kind: "unfurl-off"; readonly setting: string };

/**
 * An account held by the daemon. `409` is a destination still naming the one
 * being removed; retiring it, or declaring the account in config, is the way
 * through.
 */
export const ACCOUNT_STATUS = {
  "unknown-account-kind": 404,
  "no-such-account": 404,
  "invalid-account": 422,
  "account-secret-missing": 422,
  "account-in-use": 409,
} as const satisfies Record<AccountRefusal["kind"], number>;

/**
 * Saving a template. `404` is the id itself; `409` is a trigger tag another
 * template already claims, which is a conflict with what the pool holds; the
 * rest are `422`, the request having been understood and declined.
 */
export const TEMPLATE_STATUS = {
  "unknown-template": 404,
  "unknown-destination": 422,
  "trigger-tag-invalid": 422,
  "trigger-tag-unreserved": 422,
  "trigger-tag-taken": 409,
  "unknown-pattern-field": 422,
  "unknown-pattern-format": 422,
  "asked-invalid": 422,
} as const satisfies Record<RoutingTemplateRefusal["kind"], number>;

/**
 * Routing from one: delivery's own table, plus the template that is not there
 * and the values given for what it asks.
 */
export const TEMPLATE_ROUTING_STATUS = {
  ...DELIVERY_STATUS,
  "unknown-template": 404,
  "argument-not-asked": 422,
  "argument-missing": 422,
} as const satisfies Record<TemplateRoutingRefusal["kind"], number>;

/** Resolving one, which a preview from a template does first. */
export const TEMPLATE_RESOLVE_STATUS = {
  "no-such-item": 404,
  "unknown-template": 404,
  "argument-not-asked": 422,
} as const satisfies Record<TemplateResolveRefusal["kind"], number>;

/** The two `409`s conflict with state the caller can already read — a record that has landed, and one somebody holds a lease on. */
export const CANCEL_STATUS = {
  "no-such-record": 404,
  "not-pending": 409,
  "delivery-in-flight": 409,
} as const satisfies Record<CancelRefusal["kind"], number>;

/** Each `409` names the way through it: a pending record or a mark by hand is cancelled instead. */
export const WITHDRAW_STATUS = {
  "no-such-record": 404,
  "not-delivered": 409,
  "marked-by-hand": 409,
  "already-withdrawn": 409,
} as const satisfies Record<WithdrawRefusal["kind"], number>;

export const AMEND_MARK_STATUS = {
  "no-such-record": 404,
  "not-a-mark": 409,
  "unknown-destination": 422,
  "destination-retired": 409,
} as const satisfies Record<AmendMarkRefusal["kind"], number>;

export const REINSTATE_STATUS = {
  "no-such-record": 404,
  "not-withdrawn": 409,
  "edited-since-withdrawal": 409,
  superseded: 409,
} as const satisfies Record<ReinstateRefusal["kind"], number>;

export const LOCATE_STATUS = {
  "no-such-record": 404,
  "not-delivered": 409,
  "marked-by-hand": 409,
} as const satisfies Record<LocateRefusal["kind"], number>;

/**
 * Reading what a delivery produced. All three are `404`, distinguished by code:
 * a record with no output is ordinary rather than a fault, and nothing else in
 * the domain has a state for it.
 */
export const OUTPUT_STATUS = {
  "no-such-record": 404,
  "no-output": 404,
  "blob-missing": 404,
} as const satisfies Record<OutputRefusal["kind"], number>;

export function outputStatus<R extends OutputRefusal>(
  refusal: R,
): (typeof OUTPUT_STATUS)[R["kind"]] {
  return statusIn(OUTPUT_STATUS, refusal);
}

/** Anything wrong with a paging parameter. */
export const PARAMETER_STATUS = {
  "limit-too-large": 422,
  "bad-limit": 422,
  "bad-order": 422,
  "bad-position": 422,
} as const;

/** The counts' one parameter: a time that is not one. */
export const SINCE_STATUS = { "bad-since": 422 } as const;

/** The log's own parameter, which no surface takes. */
export const KIND_FILTER_STATUS = { "bad-kind": 422 } as const;

/** A surface's own parameter, which the log does not take. */
export const TAG_FILTER_STATUS = { "tag-invalid": 422 } as const;

/** The queue's, the feed's and the archive's: words past a search's length. */
export const WORDS_FILTER_STATUS = { "words-too-long": 422 } as const;

/** Every surface reading items takes a source. */
export const SOURCE_FILTER_STATUS = { "bad-source": 422 } as const;

/** The key a list is read by: the feed's instant, or how a list a person picks from is ranked. */
export const KEY_STATUS = { "bad-by": 422 } as const;

/** What only the feed is filtered by. */
export const FEED_FILTER_STATUS = {
  "bad-state": 422,
  "bad-destination": 422,
} as const;

/** One of the feed's own parameters, sent to a surface that does not take it. */
export const UNSUPPORTED_PARAMETER_STATUS = {
  "unsupported-parameter": 422,
} as const;

export const SUBJECT_STATUS = { "no-such-item": 404 } as const;

/** Reading several items, which names them rather than paging. */
export const ITEMS_READ_STATUS = {
  "id-required": 422,
  "limit-too-large": 422,
} as const;

/** What a batch is refused for whole, before any item in it is reached. */
export const BATCH_STATUS = {
  "limit-too-large": 422,
} as const;

/**
 * The routes' own check on `GET /v1/destinations/{id}/candidates` and on
 * `/named`, on the same terms `capability-undeclared` is refused when routing
 * an item: the request was understood and declined before the destination was
 * asked anything.
 */
export const CANDIDATES_REQUEST_STATUS = {
  "capability-undeclared": 422,
  "field-not-askable": 422,
} as const;

/** `/candidates` alone: what a field's answer depends on, carried or not. */
export const GIVEN_STATUS = {
  "given-missing": 422,
  "given-undeclared": 422,
} as const;

const ADDRESS_STATUS = {
  "unknown-route": 404,
  "method-not-allowed": 405,
} as const;

export const AUTH_STATUS = {
  unauthenticated: 401,
  /** Authenticated, and by something that is not a session to end. */
  "not-a-session": 422,
  /** Authenticated, and by something not trusted to do this. */
  "session-required": 403,
  "too-many-attempts": 429,
} as const;

/** Split by concern so a route can document only the codes it can answer with. */
const DAEMON_STATUS = {
  ...BODY_STATUS,
  ...PARAMETER_STATUS,
  ...SINCE_STATUS,
  ...KIND_FILTER_STATUS,
  ...TAG_FILTER_STATUS,
  ...WORDS_FILTER_STATUS,
  ...SOURCE_FILTER_STATUS,
  ...KEY_STATUS,
  ...FEED_FILTER_STATUS,
  ...UNSUPPORTED_PARAMETER_STATUS,
  ...UPLOAD_STATUS,
  ...SUBJECT_STATUS,
  ...ITEMS_READ_STATUS,
  ...BATCH_STATUS,
  ...CANDIDATES_REQUEST_STATUS,
  ...GIVEN_STATUS,
  ...ADDRESS_STATUS,
  ...AUTH_STATUS,
} as const satisfies Record<DaemonRefusal["kind"], number>;

function statusIn<M extends StatusMap, R extends { readonly kind: keyof M }>(
  map: M,
  refusal: R,
): M[R["kind"]] {
  const kind: R["kind"] = refusal.kind;
  return map[kind];
}

export function captureStatus<R extends CaptureRefusal>(
  refusal: R,
): (typeof CAPTURE_STATUS)[R["kind"]] {
  return statusIn(CAPTURE_STATUS, refusal);
}

export function assetStatus<R extends AssetRefusal>(
  refusal: R,
): (typeof ASSET_STATUS)[R["kind"]] {
  return statusIn(ASSET_STATUS, refusal);
}

export function assetStoreStatus<R extends AssetStoreRefusal>(
  refusal: R,
): (typeof ASSET_STORE_STATUS)[R["kind"]] {
  return statusIn(ASSET_STORE_STATUS, refusal);
}

export function archiveStatus<R extends ArchiveRefusal>(
  refusal: R,
): (typeof ARCHIVE_STATUS)[R["kind"]] {
  return statusIn(ARCHIVE_STATUS, refusal);
}

export function tagStatus<R extends TaggingRefusal>(
  refusal: R,
): (typeof TAG_STATUS)[R["kind"]] {
  return statusIn(TAG_STATUS, refusal);
}

export function untagStatus<R extends UntaggingRefusal>(
  refusal: R,
): (typeof UNTAG_STATUS)[R["kind"]] {
  return statusIn(UNTAG_STATUS, refusal);
}

export function editStatus<R extends EditRefusal>(
  refusal: R,
): (typeof EDIT_STATUS)[R["kind"]] {
  return statusIn(EDIT_STATUS, refusal);
}

export function routingStatus<R extends RoutingRefusal>(
  refusal: R,
): (typeof ROUTING_STATUS)[R["kind"]] {
  return statusIn(ROUTING_STATUS, refusal);
}

export function deliveryStatus<R extends DeliveryRefusal>(
  refusal: R,
): (typeof DELIVERY_STATUS)[R["kind"]] {
  return statusIn(DELIVERY_STATUS, refusal);
}

export function cancelStatus<R extends CancelRefusal>(
  refusal: R,
): (typeof CANCEL_STATUS)[R["kind"]] {
  return statusIn(CANCEL_STATUS, refusal);
}

export function withdrawStatus<R extends WithdrawRefusal>(
  refusal: R,
): (typeof WITHDRAW_STATUS)[R["kind"]] {
  return statusIn(WITHDRAW_STATUS, refusal);
}

export function amendMarkStatus<R extends AmendMarkRefusal>(
  refusal: R,
): (typeof AMEND_MARK_STATUS)[R["kind"]] {
  return statusIn(AMEND_MARK_STATUS, refusal);
}

export function reinstateStatus<R extends ReinstateRefusal>(
  refusal: R,
): (typeof REINSTATE_STATUS)[R["kind"]] {
  return statusIn(REINSTATE_STATUS, refusal);
}

export function locateStatus<R extends LocateRefusal>(
  refusal: R,
): (typeof LOCATE_STATUS)[R["kind"]] {
  return statusIn(LOCATE_STATUS, refusal);
}

export function destinationStatus<R extends DestinationRefusal>(
  refusal: R,
): (typeof DESTINATION_STATUS)[R["kind"]] {
  return statusIn(DESTINATION_STATUS, refusal);
}

export function retireStatus<R extends RetireRefusal>(
  refusal: R,
): (typeof RETIRE_STATUS)[R["kind"]] {
  return statusIn(RETIRE_STATUS, refusal);
}

export function destinationDeletionStatus<R extends DestinationDeletionRefusal>(
  refusal: R,
): (typeof DESTINATION_DELETION_STATUS)[R["kind"]] {
  return statusIn(DESTINATION_DELETION_STATUS, refusal);
}

export function templateStatus<R extends RoutingTemplateRefusal>(
  refusal: R,
): (typeof TEMPLATE_STATUS)[R["kind"]] {
  return statusIn(TEMPLATE_STATUS, refusal);
}

export function poolSettingStatus<R extends PoolSettingRefusal>(
  refusal: R,
): (typeof POOL_SETTING_STATUS)[R["kind"]] {
  return statusIn(POOL_SETTING_STATUS, refusal);
}

export function templateRoutingStatus<R extends TemplateRoutingRefusal>(
  refusal: R,
): (typeof TEMPLATE_ROUTING_STATUS)[R["kind"]] {
  return statusIn(TEMPLATE_ROUTING_STATUS, refusal);
}

export function templateResolveStatus<R extends TemplateResolveRefusal>(
  refusal: R,
): (typeof TEMPLATE_RESOLVE_STATUS)[R["kind"]] {
  return statusIn(TEMPLATE_RESOLVE_STATUS, refusal);
}

export function unfurlStatus<R extends RouteUnfurlRefusal>(
  refusal: R,
): (typeof UNFURL_STATUS)[R["kind"]] {
  return statusIn(UNFURL_STATUS, refusal);
}

export function accountStatus<R extends AccountRefusal>(
  refusal: R,
): (typeof ACCOUNT_STATUS)[R["kind"]] {
  return statusIn(ACCOUNT_STATUS, refusal);
}

export type DaemonStatus<R extends DaemonRefusal> =
  (typeof DAEMON_STATUS)[R["kind"]];

export function daemonStatus<R extends DaemonRefusal>(
  refusal: R,
): DaemonStatus<R> {
  return statusIn(DAEMON_STATUS, refusal);
}

export function errorBody(
  refusal:
    | AccountRefusal
    | AmendMarkRefusal
    | ArchiveRefusal
    | AssetRefusal
    | AssetStoreRefusal
    | CancelRefusal
    | CaptureRefusal
    | DaemonRefusal
    | DeliveryRefusal
    | DestinationDeletionRefusal
    | DestinationRefusal
    | EditRefusal
    | LocateRefusal
    | OutputRefusal
    | ReinstateRefusal
    | WithdrawRefusal
    | PoolSettingRefusal
    | RetireRefusal
    | RoutingRefusal
    | RoutingTemplateRefusal
    | TaggingRefusal
    | UntaggingRefusal
    | TemplateRoutingRefusal
    | RouteUnfurlRefusal,
): ErrorBody {
  const { kind, ...facts } = refusal;
  return { error: { code: kind, ...facts } };
}

/** The codes a route answers with at one status, read off the mapping itself. */
export function codesFor(
  status: number,
  ...maps: readonly StatusMap[]
): [string, ...string[]] {
  const codes = maps
    .flatMap((map) => Object.entries(map))
    .filter(([, mapped]) => mapped === status)
    .map(([code]) => code);

  const [first, ...rest] = codes;
  if (first === undefined) {
    throw new Error(`no refusal maps to ${status}`);
  }
  return [first, ...rest];
}
