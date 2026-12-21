import { Refused, Unreachable, type Medium } from "@notemap/destination-folder";

import type { Dav } from "./dav";
import {
  child,
  collectionsUnder,
  contain,
  parent,
  type Contained,
} from "./paths";

/** An ETag as the server sent it, or none where it sent none. */
type Etag = string | undefined;

/**
 * A folder under `root` in the account `dav` reaches. Collections are made
 * before each `PUT`, which Nextcloud will not do itself, and each at most once
 * for this medium: one made already answers `405` anyway.
 */
export function webdavMedium(dav: Dav, root: string): Medium<Contained, Etag> {
  const made = new Set<string>();

  return {
    locate: (target) => {
      const contained = contain(root, target);
      return contained.kind === "refused"
        ? Promise.reject(new Refused(contained.detail))
        : Promise.resolve(contained.path);
    },
    child,
    parent,

    look: async (path, signal) => {
      const looked = await dav.look(path.encoded, signal);
      switch (looked.kind) {
        case "not-there":
          return undefined;
        case "refused":
          throw new Unreachable(
            `the account refused to say what ${path.relative || "its folder"} holds (${String(looked.status)})`,
          );
        case "there":
          return looked.collection
            ? { kind: "folder" }
            : {
                kind: "file",
                ...(looked.bytes === undefined ? {} : { bytes: looked.bytes }),
              };
      }
    },
    read: async (path, signal) => {
      const fetched = await dav.get(path.encoded, signal);
      return fetched && { text: fetched.body, version: fetched.etag };
    },
    open: (path, signal) => dav.read(path.encoded, signal),

    create: async (path, contents, signal) => {
      for (const collection of collectionsUnder(path)) {
        if (made.has(collection)) continue;
        await dav.makeCollection(collection, signal);
        made.add(collection);
      }

      const created = await dav.create(path.encoded, contents, signal);
      return created === "written" ? "written" : "taken";
    },
    replace: async (path, contents, etag, signal) => {
      if (etag === undefined) {
        throw new Unreachable(
          `${path.relative} was served with no ETag, and replacing it without one loses whichever write lands second`,
        );
      }
      // `If-Match` compares strongly, so a weak validator fails it every time
      // however quiet the vault is, and a proxy compressing responses is the
      // ordinary way an ETag becomes weak.
      if (etag.startsWith("W/")) {
        throw new Unreachable(
          `${path.relative} was served the weak ETag ${etag}, which no conditional write can match — something in front of the server is rewriting them`,
        );
      }

      const replaced = await dav.replace(path.encoded, contents, etag, signal);
      return replaced === "written" ? "written" : "changed";
    },
  };
}
