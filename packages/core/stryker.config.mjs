import { base } from "../../stryker.base.mjs";

/**
 * Composition is left out: `pool.ts` and the `index.ts` of every part but
 * `views`. Each hands its arguments to the function that does the work, which
 * is mutated where it lives, and a mutant in a one-line delegate catches only a
 * swapped import, which the daemon and client suites catch by calling it end
 * to end. `views/index.ts` holds the order defaults, which are decisions, so it
 * is mutated: Stryker reads the patterns in order, and the last one says it.
 */
export default {
  ...base,
  mutate: [
    ...base.mutate,
    "!src/pool/pool.ts",
    "!src/pool/*/index.ts",
    "src/pool/views/index.ts",
  ],
};
