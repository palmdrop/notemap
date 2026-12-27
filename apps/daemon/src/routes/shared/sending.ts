import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { z } from "zod";

import { JSON_TYPE, type JSON_MEDIA_TYPE } from "../../constants";
import {
  DAEMON_STATUS,
  errorBody,
  type DaemonStatus,
  statusIn,
} from "./statuses";
import type { AppEnv, DaemonRefusal } from "../../types";
import { json } from "../../utils/responses";

type Declared = { readonly responses: object };

type Responses<R extends Declared> = R["responses"];

type JsonSchema<Response> = Response extends {
  readonly content: {
    readonly [K in typeof JSON_MEDIA_TYPE]: { readonly schema: infer Schema };
  };
}
  ? Schema extends z.ZodType
    ? Schema
    : never
  : never;

/** The statuses a route declares a JSON body for; of several routes, those every one declares. */
export type JsonStatus<R extends Declared> = keyof Responses<R> extends infer S
  ? S extends keyof Responses<R> & number
    ? [JsonSchema<Responses<R>[S]>] extends [never]
      ? never
      : S
    : never
  : never;

/**
 * Readonly all the way down, so what core holds as readonly arrays is
 * accepted where the schema's output says a mutable one.
 */
export type Frozen<T> = T extends readonly (infer Each)[]
  ? readonly Frozen<Each>[]
  : T extends object
    ? { readonly [K in keyof T]: Frozen<T[K]> }
    : T;

/** What a route may send with `status`: its schema's output, frozen. */
export type BodyOf<R extends Declared, S extends JsonStatus<R>> = Frozen<
  z.output<JsonSchema<Responses<R>[S]>>
>;

type RefusalAt<S extends number> = DaemonRefusal extends infer Each
  ? Each extends DaemonRefusal
    ? DaemonStatus<Each> extends S
      ? Each
      : never
    : never
  : never;

type Send<R extends Declared> = <S extends JsonStatus<R>>(
  status: S,
  body: BodyOf<R, S>,
  headers?: Record<string, string>,
) => Response;

export type Sending<R extends Declared> = {
  /** A fresh Response: nothing staged on the context goes out with it. */
  readonly send: Send<R>;
  /** Carries what the context has staged, a session cookie set on it. */
  readonly sendStaged: Send<R>;
  /** A refusal the daemon raises itself, at the status its table gives the kind. */
  readonly refuse: (
    refusal: RefusalAt<JsonStatus<R>>,
    headers?: Record<string, string>,
  ) => Response;
};

/** What `serve` binds last on a route: given the route's own sender. */
export type Answer<R extends Declared> = (
  context: Context<AppEnv>,
  sending: Sending<R>,
) => Response | Promise<Response>;

export function sending<R extends Declared>(
  context: Context<AppEnv>,
): Sending<R> {
  const send = (
    status: number,
    body: unknown,
    headers: Record<string, string> = {},
  ): Response => json(body, status, headers);

  return {
    send,
    sendStaged: (status, body, headers = {}) =>
      context.body(JSON.stringify(body), status as ContentfulStatusCode, {
        "content-type": JSON_TYPE,
        ...headers,
      }),
    refuse: (refusal, headers) =>
      send(statusIn(DAEMON_STATUS, refusal), errorBody(refusal), headers),
  };
}
