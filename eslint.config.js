import js from "@eslint/js";
import svelte from "eslint-plugin-svelte";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";

const FRAMEWORKS = {
  group: ["svelte", "svelte/*", "react", "react-dom", "vue"],
  message:
    "the client imports no UI framework; the shell adapts its observables.",
};

const CORE_WORLD = {
  group: [
    "node:*",
    "fs",
    "fs/*",
    "path",
    "os",
    "crypto",
    "http",
    "https",
    "net",
    "child_process",
    "worker_threads",
    "stream",
    "stream/*",
    "util",
    "events",
    "buffer",
    "process",
    "url",
    "timers",
    "timers/*",
  ],
  message: "core takes no runtime dependency; reach the world through a port.",
};

const DEEP = {
  group: ["../../*"],
  message:
    "reach across a top-level src/ folder through its alias (#folder/*, $folder in the UI); relative is for your own folder.",
};

const SUBJECTS = {
  name: "rxjs",
  importNames: ["Subject", "BehaviorSubject", "ReplaySubject", "AsyncSubject"],
  message:
    "a subject can be ended; keep it inside observable/ and pass an Observable.",
};

const LONG_FILES = [
  "apps/cli/src/tui/box.ts",
  "apps/daemon/src/routes/definitions.ts",
  "apps/ui/src/components/primitives/controls/TagSet.svelte",
  "apps/ui/src/components/process/decision.svelte.ts",
  "apps/ui/src/components/queue/Queue.svelte",
  "apps/ui/src/components/routing/CandidateBrowser.svelte",
  "packages/adapters/destination-fs/src/destination.ts",
  "packages/adapters/store-sqlite/src/pool-store.ts",
  "packages/client/src/client.ts",
  "packages/client/src/state/state.ts",
  "packages/client/src/types.ts",
];

export default tseslint.config(
  // Everything generated, none of it ours to lint: the daemon's esbuild bundle
  // and what its build copies into `public/`, the app's vite output and
  // SvelteKit's `sync` glue, and the OpenAPI document as types.
  // `.claude/` holds agent scratch, including worktrees that are whole copies
  // of this repo — linting one lints everything twice.
  {
    ignores: [
      "docs/",
      ".claude/",
      "**/dist/",
      "**/build/",
      "**/.svelte-kit/",
      "**/.stryker-tmp/",
      "**/generated.d.ts",
      "apps/daemon/public/",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs.recommended,
  prettier,
  ...svelte.configs.prettier,
  {
    // Omitting fields by destructuring rest is how a projection stays
    // exhaustive; the discarded bindings are the point, not an oversight.
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { ignoreRestSiblings: true },
      ],
    },
  },
  {
    // The shell writes its components and its rune modules in TypeScript, which
    // the Svelte parser only reads when it is handed the TypeScript one.
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: {
      parserOptions: { parser: tseslint.parser },
    },
    rules: {
      // What typescript-eslint already turns off for `.ts`: the compiler knows
      // the DOM lib, and `svelte-check` is what runs it over a component.
      "no-undef": "off",

      // `resolve()` exists for a base path, and the shell is served from the
      // origin root — two of its links leave SvelteKit for the daemon entirely.
      "svelte/no-navigation-without-resolve": "off",
    },
  },
  {
    // Counted as `wc -l` counts, so the number here is the one a terminal shows.
    files: ["**/*.ts", "**/*.svelte"],
    ignores: ["**/*.test.ts", "**/testing/**", "tests/**", "**/migrations.ts"],
    rules: {
      "max-lines": [
        "error",
        { max: 600, skipBlankLines: false, skipComments: false },
      ],
    },
  },
  {
    // Each is a file to split. Delete its line when it is under the limit;
    // never add one.
    files: LONG_FILES,
    rules: { "max-lines": "off" },
  },
  {
    // Core carries @types/node for runtime types such as AbortSignal, so the
    // compiler will not stop an import of `fs`. This will. Core reaches the
    // outside world through ports only.
    files: ["packages/core/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [CORE_WORLD, DEEP] }],
    },
  },
  {
    // The shared client is written once and drawn by every shell, so a UI
    // framework reaching it would drag the state logic back into one platform.
    // A subject can be ended, and an ended surface never emits again: they stay
    // inside `observable/`, which hands out observables that have no such method.
    files: ["packages/client/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [FRAMEWORKS, DEEP], paths: [SUBJECTS] },
      ],
    },
  },
  {
    files: ["packages/client/src/observable/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [FRAMEWORKS, DEEP] }],
    },
  },
  {
    files: [
      "apps/cli/src/**/*.ts",
      "packages/relay/src/**/*.ts",
      "apps/ui/src/**/*.{ts,svelte}",
    ],
    rules: { "no-restricted-imports": ["error", { patterns: [DEEP] }] },
  },
  {
    // Reads the repo's package.json, which sits outside `src/`.
    files: ["apps/cli/src/main.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    // A test reaches fixtures outside `src/`, and crossings no alias covers.
    files: ["**/*.test.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["packages/core/**/*.test.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [CORE_WORLD] }],
    },
  },
  {
    files: ["packages/client/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [FRAMEWORKS], paths: [SUBJECTS] },
      ],
    },
  },
);
