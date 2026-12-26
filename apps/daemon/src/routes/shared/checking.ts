import type { MiddlewareHandler } from "hono";
import type { z } from "zod";

import { JSON_MEDIA_TYPE } from "../../constants";
import type { AppEnv } from "../../types";

type Declared = {
  readonly method: string;
  readonly path: string;
  readonly responses: object;
};

/** A response its route does not declare. `onError` throws it on rather than answering `500`. */
export class ResponseMismatch extends Error {
  constructor(route: Declared, status: number, problem: string) {
    super(`${route.method.toUpperCase()} ${route.path} ${status}: ${problem}`);
    this.name = "ResponseMismatch";
  }
}

function schemaFor(
  route: Declared,
  status: number,
): { readonly declared: boolean; readonly schema?: z.ZodType } {
  const response = (route.responses as Record<string, unknown>)[
    String(status)
  ] as { content?: Record<string, { schema?: z.ZodType }> } | undefined;
  if (response === undefined) return { declared: false };
  const schema = response.content?.[JSON_MEDIA_TYPE]?.schema;
  return schema === undefined ? { declared: true } : { declared: true, schema };
}

/** Every path in what was sent that the parse did not keep. */
export function undeclared(
  sent: unknown,
  kept: unknown,
  at: string = "",
): string[] {
  if (Array.isArray(sent)) {
    if (!Array.isArray(kept)) return [];
    return sent.flatMap((each, index) =>
      undeclared(each, kept[index], `${at}[${index}]`),
    );
  }
  if (sent === null || typeof sent !== "object") return [];
  if (kept === null || typeof kept !== "object") return [];

  return Object.entries(sent).flatMap(([key, value]) => {
    const path = at === "" ? key : `${at}.${key}`;
    return Object.hasOwn(kept, key)
      ? undeclared(value, (kept as Record<string, unknown>)[key], path)
      : [path];
  });
}

/**
 * Holds what a route sends to what it declares: a status it lists, and a
 * JSON body its schema parses whole. A response `onError` made is a throw,
 * not something the route sent.
 */
export function checking(route: Declared): MiddlewareHandler<AppEnv> {
  return async (context, next) => {
    await next();
    if (context.error !== undefined) return;

    const { status } = context.res;
    const { declared, schema } = schemaFor(route, status);
    if (!declared) {
      throw new ResponseMismatch(
        route,
        status,
        "the route lists no such status",
      );
    }
    if (schema === undefined) return;

    const text = await context.res.clone().text();
    let sent: unknown;
    try {
      sent = JSON.parse(text);
    } catch {
      throw new ResponseMismatch(
        route,
        status,
        `the body is not JSON: ${text}`,
      );
    }

    const parsed = schema.safeParse(sent);
    if (!parsed.success) {
      throw new ResponseMismatch(
        route,
        status,
        `the schema refuses the body: ${JSON.stringify(parsed.error.issues)}`,
      );
    }

    const extra = undeclared(sent, parsed.data);
    if (extra.length > 0) {
      throw new ResponseMismatch(
        route,
        status,
        `the schema does not name ${extra.join(", ")}`,
      );
    }
  };
}
