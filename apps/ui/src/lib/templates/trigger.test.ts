import { expect, test } from "vitest";

import { triggerName } from "./trigger";

test.each([
  ["route/todo", "todo"],
  ["route/reading/later", "reading/later"],
  ["reading", "reading"],
  ["router/todo", "router/todo"],
])("%s is drawn as %s", (tag, drawn) => {
  expect(triggerName(tag)).toBe(drawn);
});
