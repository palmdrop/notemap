import { JSON_TYPE } from "../constants";
import { DAEMON_STATUS, errorBody, statusIn } from "../routes/shared/statuses";
import type { DaemonRefusal } from "../types";

export function json(
  body: unknown,
  status: number,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": JSON_TYPE, ...headers },
  });
}

export function refuse(
  refusal: DaemonRefusal,
  headers: Record<string, string> = {},
): Response {
  return json(errorBody(refusal), statusIn(DAEMON_STATUS, refusal), headers);
}
