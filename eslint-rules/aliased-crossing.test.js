import { RuleTester } from "eslint";
import { describe, it } from "node:test";
import tseslint from "typescript-eslint";

import rule from "./aliased-crossing.js";

RuleTester.describe = describe;
RuleTester.it = it;

const options = [
  {
    folders: ["/p/src/state", "/p/src/ports"],
    files: ["/p/src/clock.ts"],
  },
];
const at = (filename, code) => ({
  filename,
  code,
  options,
  languageOptions: { parser: tseslint.parser },
});

new RuleTester().run("aliased-crossing", rule, {
  valid: [
    at("/p/src/state/a.ts", 'import { x } from "./b";'),
    at("/p/src/state/a.ts", 'import { x } from "../state/b";'),
    at("/p/src/state/deep/a.ts", 'import { x } from "../b";'),
    at("/p/src/capture/a.ts", 'import { x } from "../errors";'),
    at("/p/src/capture/a.ts", 'import { x } from "#state/state";'),
    at("/p/src/a.ts", 'import { x } from "../../outside";'),
    at("/p/src/capture/a.ts", 'import { x } from "../statement/b";'),
    at("/p/src/capture/a.ts", 'import("../statement/b");'),
    at("/p/src/clock.ts", 'import { x } from "./clock";'),
    at("/p/src/capture/a.ts", 'import("#state/state");'),
  ],
  invalid: [
    {
      ...at("/p/src/capture/a.ts", 'import { x } from "../state/state";'),
      errors: 1,
    },
    {
      ...at("/p/src/capture/a.ts", 'import type { X } from "../state/state";'),
      errors: 1,
    },
    {
      ...at("/p/src/a.ts", 'import { x } from "./ports/store";'),
      errors: 1,
    },
    {
      ...at("/p/src/a/b/c.ts", 'export * from "../../state/state";'),
      errors: 1,
    },
    {
      ...at("/p/src/a/b.ts", 'export { x } from "../state/state";'),
      errors: 1,
    },
    {
      ...at("/p/src/capture/a.ts", 'const m = import("../state/state");'),
      errors: 1,
    },
    {
      ...at("/p/src/capture/a.ts", 'let m: typeof import("../state/state");'),
      errors: 1,
    },
    {
      ...at("/p/src/capture/a.ts", 'let m: import("../state/state").X;'),
      errors: 1,
    },
    {
      ...at("/p/src/capture/a.ts", 'import { x } from "../clock";'),
      errors: 1,
    },
    {
      ...at("/p/src/capture/a.ts", 'import { x } from "../clock.ts";'),
      errors: 1,
    },
  ],
});
