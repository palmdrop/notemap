import { access, constants, stat } from "node:fs/promises";

import {
  Rejected,
  Unusable,
  type DeliveryOutcome,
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

import { filesystemCandidates } from "./candidates";
import { filesystemMedium, UNREACHABLE } from "./medium";
import {
  contain,
  overlapsAny,
  realOverlapsAny,
  realRootOf,
  type HostPaths,
} from "./paths";
import {
  asFilesystemSettings,
  FILESYSTEM,
  FILESYSTEM_SETTINGS,
} from "./settings";

/** What the host wires: neither a renderer nor the payload types that exist is a person's setting. */
export type FilesystemDestinationConfig = {
  /** By payload type. A type with no renderer gets the default rendering. */
  readonly renderers?: Renderers;
  /** What every destination of this kind takes. */
  readonly accepts: readonly PayloadTypeName[];
  /**
   * The pool, the mirror and the assets — paths only the host knows are its
   * own. A root that contains one, or sits inside one, is refused: routing a
   * note into the mirror is destructive and nobody ever means it.
   */
  readonly reserved?: readonly string[];
  /** Whose home a `~` root means, and where a relative one starts. The host's to say. */
  readonly paths: HostPaths;
};

export function createFilesystemDestination(
  config: FilesystemDestinationConfig,
): DestinationKindAdapter {
  const renderers = config.renderers ?? {};
  const reserved = config.reserved ?? [];
  const { paths } = config;

  return {
    name: FILESYSTEM,
    label: "markdown folder",
    unit: "file",
    form: "folder",
    settingsSchema: FILESYSTEM_SETTINGS,

    /**
     * Never looks at the filesystem: an unmounted root is something a delivery
     * discovers and retries past, and refusing to describe it would turn a
     * decision worth reserving into one that cannot be made at all. The
     * overlap check is pure path arithmetic and costs nothing to run here too.
     */
    describe: (destination) => {
      const settings = asFilesystemSettings(destination.settings);
      if (settings === undefined)
        return Promise.reject(unreadable(destination));

      const overlap = overlapsAny(settings.root, reserved, paths);
      if (overlap !== undefined) {
        return Promise.reject(
          new Unusable(overlapDetail(settings.root, overlap)),
        );
      }

      return Promise.resolve({
        capabilities: capabilitiesFor({
          accepts: config.accepts,
          browsable: true,
        }),
      });
    },

    deliver: async (
      destination,
      delivery,
      signal,
    ): Promise<DeliveryOutcome> => {
      const settings = asFilesystemSettings(destination.settings);
      if (settings === undefined) {
        return { kind: "rejected", detail: why(unreadable(destination)) };
      }

      const reached = await reachRoot(settings.root, paths);
      if (typeof reached !== "string") return reached;

      const overlap = await realOverlapsAny(reached, reserved, paths);
      if (overlap !== undefined) {
        return { kind: "rejected", detail: overlapDetail(reached, overlap) };
      }

      return deliverThrough(
        filesystemMedium(reached),
        wiringOf(renderers, settings),
        delivery,
        signal,
      );
    },

    /** Reads what a delivery reads, so a root that is not there is unreachable rather than empty. */
    preview: async (destination, delivery, signal) => {
      const settings = asFilesystemSettings(destination.settings);
      if (settings === undefined) {
        throw new Rejected(why(unreadable(destination)));
      }

      // The same reach a delivery makes, so a root that is a file answers one
      // thing rather than two.
      const reached = await reachRoot(settings.root, paths);
      if (typeof reached !== "string") throw new Error(reached.detail);

      const overlap = await realOverlapsAny(reached, reserved, paths);
      if (overlap !== undefined) {
        throw new Unusable(overlapDetail(reached, overlap));
      }

      return previewThrough(
        filesystemMedium(reached),
        wiringOf(renderers, settings),
        delivery,
        signal,
      );
    },

    candidates: (destination, request) =>
      filesystemCandidates({ reserved, paths }, destination, request),

    probe: async (destination) => {
      const settings = asFilesystemSettings(destination.settings);
      if (settings === undefined) throw unreadable(destination);

      let realRoot: string;
      try {
        realRoot = await realRootOf(settings.root, paths);
      } catch (cause) {
        throw unresolvable(settings.root, cause);
      }

      const overlap = await realOverlapsAny(realRoot, reserved, paths);
      if (overlap !== undefined) {
        throw new Unusable(overlapDetail(realRoot, overlap));
      }

      if (!(await stat(realRoot)).isDirectory()) {
        throw new Rejected(`${settings.root} is not a directory`);
      }

      try {
        await access(realRoot, constants.W_OK);
      } catch (cause) {
        throw new Rejected(`${settings.root} cannot be written to`, { cause });
      }
    },

    /**
     * The file the pointer names, whether the delivery made it or added to it.
     * A folder is what placing assets points at, and its being there says
     * nothing about what was placed in it.
     */
    locate: async (destination, request) => {
      if (request.pointer === undefined) return { kind: "unknown" };

      const settings = asFilesystemSettings(destination.settings);
      if (settings === undefined) throw unreadable(destination);

      const realRoot = await realRootOf(settings.root, paths);
      const contained = await contain(realRoot, request.pointer);
      if (contained.kind === "refused") {
        return { kind: "unknown", detail: contained.detail };
      }

      try {
        const found = await stat(contained.path.absolute);
        return found.isDirectory()
          ? { kind: "unknown", detail: `${request.pointer} is a folder` }
          : { kind: "present", found: 1, of: 1 };
      } catch (cause) {
        const code = (cause as NodeJS.ErrnoException).code;
        if (code === "ENOENT" || code === "ENOTDIR") return { kind: "absent" };
        throw cause;
      }
    },
  };
}

/** Sorted on the list a delivery already sorts on, so the two answer alike. */
function unresolvable(root: string, cause: unknown): Error {
  const code = (cause as NodeJS.ErrnoException).code;
  if (code !== undefined && UNREACHABLE.includes(code)) {
    return new Error(`${root}: ${why(cause)}`, { cause });
  }

  return new Rejected(
    code === "ENOENT" ? `${root} is not there` : `${root}: ${why(cause)}`,
    { cause },
  );
}

/** Core checks settings against the schema first, so this is the two disagreeing. */
function unreadable(destination: Destination): Error {
  return new Error(`${destination.name} has no readable filesystem settings`);
}

function overlapDetail(root: string, reserved: string): string {
  return `${root} overlaps notemap's own ${reserved}`;
}

/** The root as the filesystem holds it, or why it could not be reached. */
async function reachRoot(
  root: string,
  paths: HostPaths,
): Promise<string | Unreachable> {
  try {
    const realRoot = await realRootOf(root, paths);
    return (await stat(realRoot)).isDirectory()
      ? realRoot
      : unreachable(`${root} is not a directory`);
  } catch (cause) {
    return unreachable(`${root}: ${why(cause)}`);
  }
}

type Unreachable = { readonly kind: "unreachable"; readonly detail: string };

function unreachable(detail: string): Unreachable {
  return { kind: "unreachable", detail };
}

function why(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
