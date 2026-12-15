import type { Action, ActionObserver } from "@notemap/core";

import type { Logger } from "@notemap/log";

import { logAction } from "./actions";

/**
 * Core rethrows an observer's throw as an uncaught exception, which would take
 * the daemon down over a change that has already committed. Nothing thrown
 * here leaves: a reaction that throws is logged, and a log that throws has
 * nowhere left to say so.
 */
export function observing(
  log: Logger | undefined,
  heard: ((action: Action) => void) | undefined,
): ActionObserver | undefined {
  if (log === undefined && heard === undefined) return undefined;

  const quietly = (work: () => void): void => {
    try {
      work();
    } catch {
      // Nowhere left to say so.
    }
  };

  return {
    action: (action) => {
      if (log !== undefined) quietly(() => logAction(log, action));
      if (heard === undefined) return;

      try {
        heard(action);
      } catch (cause) {
        if (log !== undefined) {
          quietly(() =>
            log.error(
              { err: cause, action: action.kind },
              "reacting to an action threw",
            ),
          );
        }
      }
    },
  };
}
