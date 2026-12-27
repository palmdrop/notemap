import type {
  FeedFilter,
  FeedKey,
  PickKey,
  Position,
  ReadOrder,
  SchemaIssue,
  SurfaceFilter,
  TagFilterRefusal,
  WordsFilterRefusal,
} from "@notemap/core";

import type { Identity } from "../auth/types";
import type { UnfurlRefusal } from "../unfurl";

/** Set by the authenticating middleware, and absent where nothing was presented. */
export type AppEnv = {
  Variables: {
    identity?: Identity;
  };
};

export type ErrorBody = {
  readonly error: { readonly code: string } & Record<string, unknown>;
};

export type DaemonRefusal =
  | { readonly kind: "malformed-json" }
  | {
      readonly kind: "malformed-envelope";
      readonly issues: readonly SchemaIssue[];
    }
  | { readonly kind: "unsupported-media-type"; readonly contentType: string }
  | {
      readonly kind: "limit-too-large";
      readonly limit: number;
      readonly max: number;
    }
  | { readonly kind: "bad-limit"; readonly limit: string }
  | {
      readonly kind: "bad-order";
      readonly order: string;
      readonly allowed: readonly string[];
    }
  | { readonly kind: "bad-position"; readonly after: string }
  | { readonly kind: "bad-since"; readonly since: string }
  | {
      readonly kind: "bad-by";
      readonly by: string;
      readonly allowed: readonly string[];
    }
  | TagFilterRefusal
  | WordsFilterRefusal
  | {
      readonly kind: "bad-state";
      readonly value: string;
      readonly allowed: readonly string[];
    }
  | { readonly kind: "bad-destination"; readonly value: string }
  | { readonly kind: "bad-source"; readonly value: string }
  | { readonly kind: "unsupported-parameter"; readonly parameter: string }
  | {
      readonly kind: "bad-kind";
      readonly value: string;
      readonly allowed: readonly string[];
    }
  | { readonly kind: "missing-filename" }
  | { readonly kind: "bad-digest"; readonly digest: string }
  | {
      readonly kind: "digest-mismatch";
      readonly expected: string;
      readonly actual: string;
    }
  | { readonly kind: "asset-too-large"; readonly max: number }
  | { readonly kind: "body-too-large"; readonly max: number }
  | { readonly kind: "no-such-item"; readonly item: string }
  | { readonly kind: "id-required" }
  /** The route's own check, before the destination is asked anything: same fact core raises when routing an item. */
  | { readonly kind: "capability-undeclared"; readonly capability: string }
  | {
      readonly kind: "field-not-askable";
      readonly capability: string;
      readonly field: string;
    }
  | {
      readonly kind: "given-missing";
      readonly capability: string;
      readonly field: string;
      readonly missing: readonly string[];
    }
  | {
      readonly kind: "given-undeclared";
      readonly capability: string;
      readonly field: string;
      readonly undeclared: readonly string[];
    }
  | { readonly kind: "unknown-route"; readonly path: string }
  | {
      readonly kind: "method-not-allowed";
      readonly method: string;
      readonly allow: readonly string[];
    }
  | { readonly kind: "unauthenticated" }
  | { readonly kind: "not-a-session"; readonly presented: "token" }
  | { readonly kind: "session-required" }
  | { readonly kind: "too-many-attempts"; readonly retryAfter: number };

export type RefusalOf<K extends DaemonRefusal["kind"]> = Extract<
  DaemonRefusal,
  { readonly kind: K }
>;

export type RouteUnfurlRefusal =
  UnfurlRefusal | { readonly kind: "unfurl-off"; readonly setting: string };

export type BodyRefusal = RefusalOf<
  "body-too-large" | "malformed-json" | "malformed-envelope"
>;

export type PageQuery =
  | {
      readonly ok: true;
      readonly limit: number;
      readonly after?: Position;
    }
  | {
      readonly ok: false;
      readonly refusal: RefusalOf<
        "bad-limit" | "limit-too-large" | "bad-position"
      >;
    };

export type FilterRefusal = RefusalOf<
  | "tag-invalid"
  | "words-too-long"
  | "bad-source"
  | "bad-state"
  | "bad-destination"
  | "unsupported-parameter"
>;

export type FilterQuery<F> =
  | { readonly ok: true; readonly filter: F }
  | { readonly ok: false; readonly refusal: FilterRefusal };

export type FeedFilterQuery = FilterQuery<FeedFilter>;
export type SurfaceFilterQuery = FilterQuery<SurfaceFilter>;

export type FeedKeyQuery =
  | { readonly ok: true; readonly by: FeedKey }
  | { readonly ok: false; readonly refusal: RefusalOf<"bad-by"> };

export type PickKeyQuery =
  | { readonly ok: true; readonly by: PickKey }
  | { readonly ok: false; readonly refusal: RefusalOf<"bad-by"> };

export type OrderedPageQuery =
  | (Extract<PageQuery, { ok: true }> & { readonly order: ReadOrder })
  | Extract<PageQuery, { ok: false }>
  | { readonly ok: false; readonly refusal: RefusalOf<"bad-order"> };
