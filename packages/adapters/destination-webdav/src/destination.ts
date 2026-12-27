import {
  Rejected,
  Unusable,
  type Destination,
  type DestinationKindAdapter,
  type PayloadTypeName,
} from "@notemap/core";
import {
  deliverThrough,
  previewThrough,
  wiringOf,
} from "@notemap/destination-folder";
import { capabilitiesFor, type Renderers } from "@notemap/output-markdown";

import { webdavCandidates } from "./candidates";
import type { CredentialResolver } from "./credentials";
import { createDav, type Dav } from "./dav";
import { webdavMedium } from "./medium";
import { contain } from "./paths";
import { asWebdavSettings, WEBDAV, webdavSettings } from "./settings";

/** What the host wires: neither a renderer nor a credential is a person's setting. */
export type WebdavDestinationConfig = {
  /** By payload type. A type with no renderer gets the default rendering. */
  readonly renderers?: Renderers;
  /** What every destination of this kind takes. */
  readonly accepts: readonly PayloadTypeName[];
  /** Turns an account's name into the account. The adapter never learns where one is held. */
  readonly credentials: CredentialResolver;
  /** Names only: an address or a secret here is one `/v1` would answer with. */
  readonly accounts?: () => readonly string[];
};

export function createWebdavDestination(
  config: WebdavDestinationConfig,
): DestinationKindAdapter {
  const renderers = config.renderers ?? {};

  return {
    name: WEBDAV,
    label: "webdav",
    unit: "file",
    form: "remote-folder",
    // Asked each time: an account may be added while the daemon runs.
    get settingsSchema() {
      return webdavSettings(config.accounts?.() ?? []);
    },

    /**
     * Never touches the network, exactly as the filesystem kind refuses to
     * touch the disk: a Nextcloud that is asleep must still be routable, with
     * the record made and the delivery deferred. That property is why deferred
     * delivery works at all. An account that is not declared is not checked for
     * here either — it satisfies the schema, and a settings screen that stalled
     * or refused over it would be answering a question nobody asked.
     */
    describe: (destination) => {
      const settings = asWebdavSettings(destination.settings);
      if (settings === undefined) {
        return Promise.reject(unreadable(destination));
      }

      return Promise.resolve({
        capabilities: capabilitiesFor({
          accepts: config.accepts,
          browsable: true,
        }),
      });
    },

    deliver: async (destination, delivery, signal) => {
      const settings = asWebdavSettings(destination.settings);
      if (settings === undefined) {
        return { kind: "rejected", detail: why(unreadable(destination)) };
      }

      let dav: Dav;
      try {
        dav = createDav(await config.credentials(settings.account));
      } catch (cause) {
        return { kind: "unreachable", detail: why(cause) };
      }

      return deliverThrough(
        webdavMedium(dav, settings.root),
        wiringOf(renderers, settings),
        delivery,
        signal,
      );
    },

    /** Reads what a delivery reads, so an account that is asleep cannot be previewed against. */
    preview: async (destination, delivery, signal) => {
      const settings = asWebdavSettings(destination.settings);
      if (settings === undefined) {
        throw new Rejected(why(unreadable(destination)));
      }

      const dav = createDav(await config.credentials(settings.account));

      return previewThrough(
        webdavMedium(dav, settings.root),
        wiringOf(renderers, settings),
        delivery,
        signal,
      );
    },

    /**
     * One `PROPFIND` at `Depth: 1` per scope, which is what the typed line asks
     * for a level at a time. It reaches the server, so an account that is
     * asleep answers unreachable here and the line goes on being typed — the
     * same arrangement the filesystem kind has with an unmounted drive.
     */
    candidates: webdavCandidates(config.credentials),

    /**
     * A rejected credential is `Rejected` here and `Unreachable` to a delivery:
     * the delivery is right to retry one, a password having possibly just been
     * rotated, and a person asking now is owed the answer that it is wrong.
     */
    probe: async (destination, signal) => {
      const settings = asWebdavSettings(destination.settings);
      if (settings === undefined) throw unreadable(destination);

      // `Unusable`, not `Rejected`: nothing was reached, so nothing refused
      // anything. An account nobody declared is a destination that cannot be
      // made sense of at all — a config edit away, and not a retry away, which
      // is the one thing `unreachable` would promise.
      let dav: Dav;
      try {
        dav = createDav(await config.credentials(settings.account));
      } catch (cause) {
        throw new Unusable(why(cause), { cause });
      }

      const root = contain(settings.root, "");
      if (root.kind === "refused") throw new Rejected(root.detail);

      const looked = await dav.look(root.path.encoded, signal);
      const where = named(settings.root);

      switch (looked.kind) {
        case "there":
          if (!looked.collection) {
            throw new Rejected(`${where} is a file rather than a folder`);
          }
          return;

        case "not-there":
          throw new Rejected(`${where} is not there`);

        case "refused":
          throw new Rejected(refusal(where, looked.status));
      }
    },

    /** On the filesystem kind's terms: the note, never the folder assets were placed in. */
    locate: async (destination, request, signal) => {
      if (request.pointer === undefined) return { kind: "unknown" };

      const settings = asWebdavSettings(destination.settings);
      if (settings === undefined) throw unreadable(destination);

      const dav = createDav(await config.credentials(settings.account));
      const note = contain(settings.root, request.pointer);
      if (note.kind === "refused") {
        return { kind: "unknown", detail: note.detail };
      }

      const looked = await dav.look(note.path.encoded, signal);
      switch (looked.kind) {
        case "there":
          return looked.collection
            ? { kind: "unknown", detail: `${request.pointer} is a folder` }
            : { kind: "present", found: 1, of: 1 };
        case "not-there":
          return { kind: "absent" };
        case "refused":
          return {
            kind: "unknown",
            detail: refusal(request.pointer, looked.status),
          };
      }
    },
  };
}

/** A blank root is the account's own collection, which has no name to give. */
function named(root: string): string {
  return root === "" ? "the account's own folder" : root;
}

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
/** Answered by an address that is served but is not a DAV collection. */
const NO_SUCH_METHOD = 405;

function refusal(where: string, status: number): string {
  if (status === UNAUTHORIZED || status === FORBIDDEN) {
    return `the account's credentials were refused, with ${status}`;
  }

  if (status === NO_SUCH_METHOD) {
    return `${where} does not answer PROPFIND, so the account's address is not a WebDAV collection`;
  }

  return `${where} answered ${status}`;
}

/** Core checks settings against the schema first, so this is the two disagreeing. */
function unreadable(destination: Destination): Error {
  return new Error(`${destination.name} has no readable webdav settings`);
}

function why(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
