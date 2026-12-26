import { base } from "../../stryker.base.mjs";

/**
 * Composition is left out: `pool.ts`, the `index.ts` of every part but
 * `views`, and the builder at the foot of each single-file part. Each hands its
 * arguments to the function that does the work, which is mutated where it
 * lives, and a mutant in a one-line delegate catches only a swapped import,
 * which the daemon and client suites catch by calling it end to end.
 * `views/index.ts` holds the order defaults, which are decisions, so it is
 * mutated.
 */
export default {
  ...base,
  mutate: [
    ...base.mutate,
    "!src/pool/pool.ts",
    "!src/pool/assets/index.ts",
    "!src/pool/destinations/index.ts",
    "!src/pool/items/index.ts",
    "!src/pool/routing/index.ts",
    "!src/pool/templates/index.ts",
  ],
};
