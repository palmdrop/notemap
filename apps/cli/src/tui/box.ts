import { EXIT } from "#system/exit";

import type { Context } from "#commands/context";

export function box(context: Context): Promise<number> {
  context.io.err("The capture box is not drawn yet.");
  return Promise.resolve(EXIT.usage);
}
