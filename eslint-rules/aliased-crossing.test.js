import { RuleTester } from "eslint";
import { describe, it } from "node:test";

import rule from "./aliased-crossing.js";

RuleTester.describe = describe;
RuleTester.it = it;

const options = [{ folders: ["/p/src/state", "/p/src/ports"] }];
const at = (filename, code) => ({ filename, code, options });

new RuleTester().run("aliased-crossing", rule, {
  valid: [
    at("/p/src/state/a.ts", 'import { x } from "./b";'),
    at("/p/src/state/a.ts", 'import { x } from "../state/b";'),
    at("/p/src/capture/a.ts", 'import { x } from "../errors";'),
    at("/p/src/capture/a.ts", 'import { x } from "#state/state";'),
    at("/p/src/a.ts", 'import { x } from "../../outside";'),
  ],
  invalid: [
    {
      ...at("/p/src/capture/a.ts", 'import { x } from "../state/state";'),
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
  ],
});
