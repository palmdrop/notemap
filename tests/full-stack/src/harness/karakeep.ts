import { afterEach } from "vitest";

// The karakeep adapter's own fake, taken from its source for the reason
// `dav.ts` takes the webdav one: a second copy here would drift.
import {
  startKarakeepServer,
  type KarakeepServer,
} from "../../../../packages/adapters/destination-karakeep/src/testing/karakeep-server.ts";

export type { KarakeepServer };

/** A fake Karakeep per test, stopped whether or not the test got that far. */
export function karakeepServers(): () => Promise<KarakeepServer> {
  const started: KarakeepServer[] = [];

  afterEach(async () => {
    for (const each of started.splice(0)) await each.close();
  });

  return async () => {
    const one = await startKarakeepServer();
    started.push(one);
    return one;
  };
}
