import type { RefusalCode } from "#api/types";

type Facts = Record<string, unknown>;

type Refusal = {
  readonly error?: { readonly code?: string } & Facts;
};

/** The pool answered, and said no. What it refuses does not become true by retrying. */
export class Refused extends Error {
  readonly code: RefusalCode | (string & {});

  constructor(code: RefusalCode | (string & {}), message: string) {
    super(message);
    this.name = "Refused";
    this.code = code;
  }
}

/**
 * The daemon is there and would not consider the request: nobody is signed in,
 * or the credential lapsed. Not a refusal — the pool never weighed the work —
 * so what is queued keeps its place and goes again once someone signs in.
 */
export class Unauthenticated extends Error {
  constructor(said = "you are signed out; sign in to reach this pool") {
    super(said);
    this.name = "Unauthenticated";
  }
}

/** The pool could not be reached, or did not decide. Nothing is known either way. */
export class Unreachable extends Error {
  constructor(cause: unknown, said = "the daemon is not reachable") {
    super(said, { cause });
    this.name = "Unreachable";
  }
}

/**
 * A collection of the client's own store could not be read. Nothing writes over
 * a collection it failed to read, so what is in there is not lost — but this
 * session came up without it.
 */
export class Unreadable extends Error {
  readonly collection: string;

  constructor(collection: string, cause: unknown) {
    super(`the client's store could not be read: ${collection}`, { cause });
    this.name = "Unreadable";
    this.collection = collection;
  }
}

/** The pool answering is not the pool the cache describes. */
export class PoolChanged extends Error {
  readonly held: string;
  readonly answering: string;

  constructor(held: string, answering: string) {
    super("this is a different pool; what was cached for the last one is gone");
    this.name = "PoolChanged";
    this.held = held;
    this.answering = answering;
  }
}

/**
 * Every code the document declares has a reading. Removing one stops the build,
 * which is the point: core reports facts, and turning one into a sentence a
 * person can act on is the client's job.
 */
const SAID: {
  readonly [C in RefusalCode]: string | ((facts: Facts) => string);
} = {
  "account-in-use": (facts) =>
    `${String(facts["destinations"])} destination(s) still use that account; retire them first`,
  "account-secret-missing": "a new account needs its password or token",
  "address-refused": "that link points inside a network, which is never read",
  "already-archived": "that item is already archived",
  "already-marked":
    "that item is already marked Manual; amend the mark instead",
  "already-retired": "that destination is already retired",
  "asset-id-conflict":
    "that upload id already names a different file; pick the file again",
  "asset-too-large": (facts) =>
    `that file is larger than this daemon accepts (${String(facts["max"])} bytes)`,
  "bad-digest": "the upload's checksum is not readable",
  "bad-limit": "the app asked for a page size this daemon will not serve",
  "bad-kind": "the app asked for a kind of entry this daemon does not write",
  "bad-order": "the app asked for an order this daemon does not have",
  "bad-position": "the app lost its place in the list; reload",
  "bad-since": "the app asked about a time that is not one; reload",
  "bad-by": "the app asked for an order this daemon does not have",
  "bad-state": "the app asked for a state this daemon does not know",
  "bad-destination": "a destination filter needs a destination",
  "bad-source": "a source filter needs a source",
  "bad-url": "that is not a link this daemon will read",
  "blob-missing": "the stored file is gone from this daemon's disk",
  "blob-reclaimed":
    "the file was cleared away as it arrived; it will be sent again",
  "body-too-large": (facts) =>
    `that is larger than this daemon reads in one request (${String(facts["max"])} bytes)`,
  "capability-undeclared": "that destination cannot do this",
  "capture-id-conflict": "that capture already exists, with different content",
  "delivery-in-flight":
    "that delivery has already started; it cannot be called back",
  "destination-in-use":
    "something has already been sent there, so it cannot be deleted; retire it instead",
  "destination-retired":
    "that destination is retired; offer it again to route to it",
  "destination-unusable":
    "this daemon cannot make sense of that destination's settings",
  "digest-mismatch": "the upload arrived corrupted; pick the file again",
  "field-not-askable": "that field cannot be browsed; type it instead",
  "given-missing":
    "fill in what that field depends on first, or type it instead",
  "given-undeclared":
    "the app asked that field about something it does not depend on",
  "id-required": "the app asked for items without naming any",
  "invalid-account": "those are not details this kind of account can use",
  "invalid-destination-settings":
    "those settings are not ones this daemon can use",
  "item-purged": "that item was purged",
  "limit-too-large":
    "the app asked for more at once than this daemon will serve",
  "malformed-envelope": (facts) => unreadable(facts["issues"]),
  "malformed-json": "the app sent something this daemon cannot read",
  "missing-filename": "the file has no name",
  "no-output": "that delivery kept no copy of what it sent",
  "no-such-account":
    "that account is not held by this daemon; one in the config file is changed there",
  "no-such-asset": "the upload is gone; pick the file again",
  "no-such-item": "that item is not here",
  "no-such-record": "that routing record is not here",
  "not-a-session":
    "an access token is not a session to sign out of; revoke it instead",
  "not-archived": "that item is not archived",
  "not-retired": "that destination is not retired",
  "not-pending": "that delivery has already been decided",
  "not-delivered": "that delivery has not landed yet; cancel it instead",
  "marked-by-hand": "that was marked by hand; cancel it instead",
  "not-a-mark": "that is a delivery, not a Manual mark; withdraw it instead",
  "already-withdrawn": "that delivery is already withdrawn",
  "not-withdrawn": "that delivery was never withdrawn",
  "edited-since-withdrawal":
    "this was edited after the delivery was withdrawn, so it cannot stand for it again",
  superseded:
    "the same template has routed this again since, so the withdrawn delivery stays withdrawn",
  "payload-invalid": "nothing to capture",
  "pool-setting-invalid": (facts) =>
    facts["expected"] === "key-change"
      ? "that is not a shortcut this pool can keep"
      : `that setting needs a ${String(facts["expected"])}, not what was sent`,
  "pool-setting-full": (facts) =>
    `${String(facts["limit"])} shortcuts have been changed, the most this pool can keep`,
  "payload-type-changed": "an edit cannot change what kind of thing this is",
  "payload-type-unsupported":
    "that destination does not accept this kind of item",
  "session-required":
    "only someone signed in may manage access tokens and accounts",
  "tag-invalid": "a tag needs something in it",
  "words-too-long": "that is longer than a search can be",
  "unknown-account-kind": "this daemon has no kind of account by that name",
  "source-item-changed":
    "something else in the pool was captured under that id, saying something different",
  "source-item-diverged":
    "that was changed where it came from and here too, so it arrives as a capture of its own",
  "continues-not-head":
    "that is not the latest of its line, edited here, from the same source",
  "not-head":
    "that was revised or continued since; edit the newest one instead",
  "arguments-invalid": "that destination needs different arguments",
  "content-invalid": "those words are not something this kind of item can hold",
  "too-many-attempts": (facts) =>
    `too many sign-ins have been tried; wait ${String(facts["retryAfter"])} seconds and try again`,
  unauthenticated: "you are signed out; sign in to reach this pool",
  "unknown-asset": "the upload is gone; pick the file again",
  "unknown-destination": "that destination is not here",
  "unknown-template": "that template is not here",
  "trigger-tag-invalid": "a trigger tag needs something in it",
  "trigger-tag-unreserved":
    'a tag that files an item has to start with "route/", so nobody types one by accident',
  "trigger-tag-taken": "another template already files items with that tag",
  "trigger-refused": (facts) =>
    `that tag files items somewhere, and its template cannot: ${String(facts["detail"])}. The tag was not applied — fix the template in settings, then tag it again`,
  "trigger-tag-held":
    "that tag filed this item, and what it filed is still there — cancel the routing to take the tag back",
  "unknown-pattern-field": (facts) =>
    `there is no "${String(facts["field"])}" to put in a place; captured_at, item and source are what there is`,
  "asked-invalid": (facts) =>
    `a template cannot ask for "${String(facts["field"])}" each time; that one is notemap's to fill in`,
  "argument-not-asked": (facts) =>
    `that template fixes "${String(facts["field"])}", so it cannot be given a value when it is applied`,
  "argument-missing": (facts) =>
    `that template needs a value for "${String(facts["field"])}" and has no default`,
  "unknown-pattern-format": (facts) =>
    `"${String(facts["format"])}" is not one of the ways a date can be written here`,
  "unknown-destination-kind": (facts) =>
    `this daemon has no adapter for "${String(facts["destinationKind"])}" destinations`,
  "unknown-payload-type": (facts) =>
    `this daemon has no "${String(facts["type"])}" payload type configured`,
  "unknown-pool-setting": (facts) =>
    `this daemon has no "${String(facts["setting"])}" setting`,
  "unfurl-off": "showing link previews is turned off for this pool",
  unreachable: "the destination could not be reached",
  "unsupported-parameter": (facts) =>
    `this list does not take ${String(facts["parameter"])}`,
  "unsupported-media-type": "this daemon does not accept that kind of request",
};

/** What the daemon found wrong with a field it could not read, by its schema keyword. */
const WRONG: Readonly<Record<string, string>> = {
  required: "is missing",
  minLength: "is empty",
  type: "is the wrong kind of value",
  additionalProperties: "is not something this daemon takes",
  enum: "is not one of the values this daemon takes",
  format: "is not written the way this daemon reads it",
};

/** The first field the daemon names, which on a form is the one to fix: `name is empty`. */
function unreadable(issues: unknown): string {
  const first: unknown = Array.isArray(issues) ? issues[0] : undefined;
  const { path, keyword } =
    typeof first === "object" && first !== null
      ? (first as { path?: unknown; keyword?: unknown })
      : {};
  const field =
    typeof path === "string"
      ? path
          .split("/")
          .filter((step) => step !== "")
          .join(".")
      : "";
  if (field === "") return "the app sent something this daemon cannot read";

  return `${field} ${WRONG[String(keyword)] ?? "is not something this daemon can read"}`;
}

export function readRefusal(body: unknown): Refused {
  const error = (body as Refusal | undefined)?.error;
  const code = error?.code;
  if (code === undefined) return new Refused("unknown", "something went wrong");

  return new Refused(code, sentenceFor(code, error ?? {}));
}

function sentenceFor(code: string, facts: Facts): string {
  const said = (SAID as Record<string, (typeof SAID)[RefusalCode] | undefined>)[
    code
  ];
  if (said === undefined) return `refused: ${code}`;

  return typeof said === "string" ? said : said(facts);
}

export function saidBy(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
