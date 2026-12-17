export type Body = string | AsyncIterable<Uint8Array>;

export type Credentialed = {
  readonly method: string;
  /** The credential among them, which goes to `url` and nowhere else. */
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: Body;
  readonly signal?: AbortSignal | undefined;
};

/** How a request that got no answer to read is said, in the caller's own words and errors. */
export type Unanswered = {
  /** What the request carries, as its caller names it: a credential, a token, a key. */
  readonly carrying: string;
  readonly unreachable: (
    message: string,
    options?: { cause: unknown },
  ) => Error;
};

/**
 * `fetch` for a request that carries a credential. Whatever status the server
 * answered comes back for the caller to read, except a redirect: one followed
 * would carry the credential to whatever address the answer named, so it is
 * refused, its body never read, and its location only named in the error.
 */
export async function credentialed(
  url: string,
  request: Credentialed,
  unanswered: Unanswered,
): Promise<Response> {
  let response: Response;

  try {
    response = await fetch(url, {
      method: request.method,
      headers: request.headers,
      ...bodyOf(request.body),
      redirect: "manual",
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    } as RequestInit);
  } catch (cause) {
    throw unanswered.unreachable(`${request.method} ${url}: ${why(cause)}`, {
      cause,
    });
  }

  if (response.status >= 300 && response.status < 400) {
    void response.body?.cancel();
    throw unanswered.unreachable(
      `${url} answered ${response.status} to ${request.method}, and a ${unanswered.carrying} is never carried to ${response.headers.get("location") ?? "wherever that points"}`,
    );
  }

  return response;
}

function bodyOf(body: Body | undefined): object {
  if (body === undefined) return {};
  if (typeof body === "string") return { body };
  // A body that arrives chunk by chunk cannot be sent before the server has
  // answered its headers, which is what `half` says.
  return { body, duplex: "half" };
}

function why(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
