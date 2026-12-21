import { answered, type Api } from "#api/http";
import { readRefusal, Refused } from "../errors";
import type { SessionState } from "../session/session";

/** The largest file this install takes, as the client last heard it. */
export type Limits = {
  /** Asks the pool, where it can answer and has not yet. */
  ask(): Promise<void>;
  /** Drops what was heard, for a session that ended or a pool that changed. */
  forget(): void;
  /**
   * In the pool's own words, rather than when the drain sends the file, which
   * may be days after the person has moved on.
   */
  refused(file: File): Refused | undefined;
};

export type LimitsDeps = {
  readonly api: Api;
  readonly session: () => SessionState;
};

export function createLimits({ api, session }: LimitsDeps): Limits {
  let maxUpload: number | undefined;
  /** Whether the pool has answered since the limit was forgotten, so a daemon without the route is not asked every probe. */
  let answeredSince = false;
  /** Moved on whenever the limit is forgotten, so an answer to an earlier question is not written over the reset. */
  let asked = 0;
  /** Which of those questions is out, so a probe and a sign-in landing together ask once. */
  let asking: number | undefined;

  return {
    // Asked only where it can be answered: a `401` from anywhere reads as a
    // session that lapsed, and drops the cache with it.
    async ask() {
      const current = session();
      if (!current.known || (current.required && !current.signedIn)) return;
      if (answeredSince || asking === asked) return;

      const question = asked;
      asking = question;
      try {
        const limits = await answered(api.GET("/v1/assets/limits"));
        if (question !== asked) return;
        maxUpload = limits.maxUpload;
        answeredSince = true;
      } catch (error) {
        if (question === asked && error instanceof Refused) {
          answeredSince = true;
        }
      } finally {
        if (asking === question) asking = undefined;
      }
    },

    forget() {
      maxUpload = undefined;
      answeredSince = false;
      asked += 1;
    },

    refused(file) {
      return maxUpload !== undefined && file.size > maxUpload
        ? readRefusal({ error: { code: "asset-too-large", max: maxUpload } })
        : undefined;
    },
  };
}
