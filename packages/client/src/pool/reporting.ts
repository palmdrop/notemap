import type { Transport } from "#ports/transport";

/**
 * A 5xx is not evidence of reach: `undecided` reads one as a socket that never
 * opened. Except a 503 in the daemon's own error grammar, which only the daemon
 * writes: it is there, asking for the request again. A 401 is the opposite of
 * a 5xx — the daemon is plainly there — and it is the only notice a client gets
 * that a credential lapsed, since nothing announces an expiry.
 */
export function reporting(
  transport: Transport,
  answered: (reached: boolean) => void,
  lapsed: () => void,
): Transport {
  return {
    ...transport,
    async fetch(request) {
      try {
        const response = await transport.fetch(request);
        answered(response.status < 500 || (await askedAgain(response)));
        if (response.status === 401) lapsed();
        return response;
      } catch (error) {
        answered(false);
        throw error;
      }
    },
  };
}

async function askedAgain(response: Response): Promise<boolean> {
  if (response.status !== 503) return false;
  try {
    const body = (await response.clone().json()) as {
      error?: { code?: unknown };
    };
    return typeof body.error?.code === "string";
  } catch {
    return false;
  }
}
