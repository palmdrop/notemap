import type { Destination } from "@notemap/core";
import { at, VAULT } from "@notemap/destination-folder/testing";

import type { CredentialResolver } from "../credentials";
import { WEBDAV } from "../settings";
import type { DavServer } from "./dav-server";

export {
  bytes,
  deliveredAsset,
  delivery,
  TEXT,
} from "@notemap/destination-folder/testing";

export const ACCOUNT = "nextcloud";

/** A destination row of this kind, which is what every call is handed. */
export function destinationRow(settings: {
  account?: string;
  root: string;
  frontmatter?: string;
  hashtags?: boolean;
}): Destination {
  return {
    id: VAULT,
    name: "Vault",
    kind: WEBDAV,
    settings: {
      account: settings.account ?? ACCOUNT,
      root: settings.root,
      ...(settings.frontmatter === undefined
        ? {}
        : { frontmatter: settings.frontmatter }),
      ...(settings.hashtags === undefined
        ? {}
        : { hashtags: settings.hashtags }),
    },
    createdAt: at("2026-09-01T09:00:00.000Z"),
    modifiedAt: at("2026-09-01T09:00:00.000Z"),
  };
}

/** The host half, as `ports.ts` supplies it, over a server standing in for Nextcloud. */
export function resolverFor(server: DavServer): CredentialResolver {
  return (account) =>
    account === ACCOUNT
      ? Promise.resolve({
          baseUrl: server.baseUrl,
          username: server.username,
          password: server.password,
        })
      : Promise.reject(new Error(`no webdav account named ${account}`));
}
