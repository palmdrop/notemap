import { access, constants, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

import {
  Rejected,
  Unusable,
  type Delivery,
  type DeliveryOutcome,
  type Destination,
  type DestinationKindAdapter,
  type PayloadTypeName,
} from "@notemap/core";
import {
  createFile,
  readWithSnapshot,
  replaceIfUnchanged,
  type Snapshot,
} from "@notemap/fs";

import {
  APPEND,
  asAppendToFileArguments,
  asCreateFileArguments,
  asCreateOrAppendFileArguments,
  capabilitiesFor,
  conversionOf,
  fileOf,
  folderModeOf,
  frontmatterModeOf,
  CREATE,
  CREATE_OR_APPEND,
  deriveFilename,
  insertUnder,
  folderPointer,
  markdownOutput,
  numbered,
  placedOutput,
  placeOf,
  PLACE_ASSETS,
  renderNote,
  RenderingFailed,
  hashtagsOf,
  triggerTagsOf,
  type FrontmatterMode,
  type Note,
  type Renderers,
} from "@notemap/output-markdown";

import { assetNames, placeAssets } from "./assets";
import { filesystemCandidates } from "./candidates";
import {
  carryOutPlacing,
  composePlacing,
  placingFolderMissing,
} from "./placing";
import { Contended, Refused } from "./errors";
import {
  contain,
  overlapsAny,
  realOverlapsAny,
  realRootOf,
  type Contained,
  type HostPaths,
} from "./paths";
import {
  asFilesystemSettings,
  FILESYSTEM,
  FILESYSTEM_SETTINGS,
  type FilesystemSettings,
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

const UNREACHABLE: readonly string[] = [
  "EACCES",
  "EPERM",
  "EROFS",
  "ENOSPC",
  "EIO",
];

export function createFilesystemDestination(
  config: FilesystemDestinationConfig,
): DestinationKindAdapter {
  const renderers = config.renderers ?? {};
  const reserved = config.reserved ?? [];
  const { paths } = config;

  return {
    name: FILESYSTEM,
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

      try {
        if (delivery.capability === PLACE_ASSETS) {
          const placing = await composePlacing(
            reached,
            delivery,
            { exact: true },
            signal,
          );

          const missing = await placingFolderMissing(placing, delivery);
          if (missing !== undefined) {
            return { kind: "rejected", detail: `${missing} is missing` };
          }

          await carryOutPlacing(placing, signal);
          const pointer = folderPointer(placing.folder.relative);
          return {
            kind: "delivered",
            ...(pointer === undefined ? {} : { pointer }),
            output: placedOutput(placing.placed, placing.folder.relative),
          };
        }

        const composed = await compose(
          wiringFor(reached, renderers, settings),
          delivery,
        );

        const missing = await folderMissing(composed, delivery);
        if (missing !== undefined) {
          return { kind: "rejected", detail: `${missing} is missing` };
        }

        await carryOut(composed, delivery, signal);
        // No url: a path on this host is nowhere a phone can follow.
        return {
          kind: "delivered",
          pointer: composed.note.relative,
          output: markdownOutput(composed.written, composed.dropped),
        };
      } catch (cause) {
        return failure(cause);
      }
    },

    /** Reads what a delivery reads, so a root that is not there is unreachable rather than empty. */
    preview: async (destination, delivery) => {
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

      try {
        if (delivery.capability === PLACE_ASSETS) {
          const placing = await composePlacing(reached, delivery, {
            exact: false,
          });
          return placedOutput(placing.placed, placing.folder.relative);
        }

        const composed = await compose(
          wiringFor(reached, renderers, settings),
          delivery,
        );
        return markdownOutput(composed.written, composed.dropped);
      } catch (cause) {
        const failed = failure(cause);
        if (failed.kind === "rejected") throw new Rejected(failed.detail);
        throw cause;
      }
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

type Wiring = {
  readonly realRoot: string;
  readonly renderers: Renderers;
  /** The destination's own, which a delivery's own argument overrides. */
  readonly frontmatter?: FrontmatterMode;
  /** The same, for whether its tags go at the foot as hashtags. */
  readonly hashtags?: boolean;
};

function wiringFor(
  realRoot: string,
  renderers: Renderers,
  settings: FilesystemSettings,
): Wiring {
  return {
    realRoot,
    renderers,
    ...(settings.frontmatter === undefined
      ? {}
      : { frontmatter: settings.frontmatter }),
    ...(settings.hashtags === undefined ? {} : { hashtags: settings.hashtags }),
  };
}

/**
 * What a delivery would put in the vault, worked out without putting any of it
 * there. Delivering is this plus the writes; previewing is this and nothing.
 */
type Composition = {
  readonly note: Contained;
  /** What this delivery contributes: for an append into a note that is there, what was inserted. */
  readonly written: string;
  readonly file: string;
  /**
   * What the write holds the note to. A create refuses a name that is taken;
   * an append that found no note is retried past one appearing, and one that
   * found a note is retried past it changing.
   */
  readonly expects: "new" | "absent" | Snapshot;
  /** What the rendering could not carry, where it could not carry everything. */
  readonly dropped?: string;
};

function compose(wiring: Wiring, delivery: Delivery): Promise<Composition> {
  switch (delivery.capability) {
    case CREATE:
      return composeCreate(wiring, delivery);
    case APPEND:
      return composeAppend(wiring, delivery);
    case CREATE_OR_APPEND:
      return composeCreateOrAppend(wiring, delivery);
    default:
      throw new Refused(`no capability named ${delivery.capability}`);
  }
}

/**
 * The folder `require` asked for, where it is not there. Looked for here rather
 * than at the decision: a template routes against vaults that are routinely
 * asleep, so the only moment worth asking at is the write.
 *
 * `rejected`, so the delivery is abandoned on the first attempt and the item
 * comes back to the queue with the decision handed back — a folder that moved
 * will not come back on its own.
 */
async function folderMissing(
  composed: Composition,
  delivery: Delivery,
): Promise<string | undefined> {
  if (folderModeOf(delivery.arguments) !== "require") return undefined;

  const folder = dirname(composed.note.relative);
  const absolute = dirname(composed.note.absolute);
  if ((await found(absolute)) !== undefined) return undefined;

  return folder === "." ? "the destination's own folder" : `${folder}/`;
}

/**
 * The assets land before the note that links them: one written before a `link`
 * that then loses a race is left as debris, in exchange for never overwriting.
 */
async function carryOut(
  composed: Composition,
  delivery: Delivery,
  signal?: AbortSignal,
): Promise<void> {
  await placeAssets(dirname(composed.note.absolute), delivery.assets, signal);

  if (typeof composed.expects === "object") {
    // An open editor's buffer still overwrites this on its next save.
    const replaced = await replaceIfUnchanged(
      composed.note.absolute,
      composed.file,
      composed.expects,
    );
    if (!replaced) {
      throw new Contended(
        `${composed.note.relative} changed after it was read`,
      );
    }
    return;
  }

  try {
    await createFile(composed.note.absolute, composed.file);
  } catch (cause) {
    const taken = (cause as NodeJS.ErrnoException).code === "EEXIST";
    if (taken && composed.expects === "absent") {
      throw new Contended(
        `${composed.note.relative} appeared after it was read`,
      );
    }
    throw cause;
  }
}

function composeCreate(
  wiring: Wiring,
  delivery: Delivery,
): Promise<Composition> {
  const args = asCreateFileArguments(delivery.arguments);
  if (args === undefined) {
    throw new Refused("that is not a create argument set");
  }

  const filename = args.filename ?? deriveFilename(delivery);
  return create(wiring, delivery, join(args.directory, filename));
}

function composeAppend(
  wiring: Wiring,
  delivery: Delivery,
): Promise<Composition> {
  const args = asAppendToFileArguments(delivery.arguments);
  if (args === undefined) {
    throw new Refused("that is not an append argument set");
  }

  return append(wiring, delivery, args.path, args.heading);
}

/**
 * Composed of the other two rather than deciding anything of its own: an absent
 * file is what `append` already creates, and a missing folder is what writing
 * one already makes. What this capability adds is *when* the choice is made —
 * here, against the vault as it is, rather than in a composer that may have had
 * nothing to ask.
 */
function composeCreateOrAppend(
  wiring: Wiring,
  delivery: Delivery,
): Promise<Composition> {
  const args = asCreateOrAppendFileArguments(delivery.arguments);
  if (args === undefined) {
    throw new Refused("that is not a create-or-append argument set");
  }

  const place = placeOf(args.path);
  if (place.filename === undefined) {
    return createBesideTaken(wiring, delivery, place.directory, args.heading);
  }
  return append(
    wiring,
    delivery,
    join(place.directory, place.filename),
    args.heading,
  );
}

/**
 * A name derived from the item is never appended to: two captures that begin
 * alike would otherwise share a note nobody chose. The first of `name`,
 * `name-1`, … that is free. On a retry, also one holding exactly what this
 * delivery writes as a new note, which is its own last attempt landing after
 * all; on a first attempt that is another capture saying the same words.
 */
async function createBesideTaken(
  wiring: Wiring,
  delivery: Delivery,
  directory: string,
  heading?: string,
): Promise<Composition> {
  const derived = deriveFilename(delivery);

  for (let step = 0; ; step += 1) {
    const note = await locate(
      wiring.realRoot,
      join(directory, numbered(derived, step)),
    );
    if ((await found(note.absolute)) === "folder") continue;

    const rendered = render(wiring, delivery, note);
    const file = fresh(rendered, heading);
    const existing = await readWithSnapshot(note.absolute);
    if (
      existing !== undefined &&
      (delivery.attempt <= 1 || existing.text !== file)
    ) {
      continue;
    }

    return {
      note,
      written: file,
      file,
      expects: existing?.snapshot ?? "absent",
      ...said(rendered.dropped),
    };
  }
}

async function create(
  wiring: Wiring,
  delivery: Delivery,
  target: string,
): Promise<Composition> {
  const note = await locate(wiring.realRoot, target);

  const there = await found(note.absolute);
  if (there === "folder") throw folderRefusal(note);
  if (there === "file") {
    throw new Refused(`${note.relative} is already there`);
  }

  const rendered = render(wiring, delivery, note);
  const file = fileOf(rendered.frontmatter, rendered.body);

  return {
    note,
    written: file,
    file,
    expects: "new",
    ...said(rendered.dropped),
  };
}

async function append(
  wiring: Wiring,
  delivery: Delivery,
  target: string,
  heading?: string,
): Promise<Composition> {
  const note = await locate(wiring.realRoot, target);
  if ((await found(note.absolute)) === "folder") throw folderRefusal(note);
  const rendered = render(wiring, delivery, note);

  const existing = await readWithSnapshot(note.absolute);
  if (existing === undefined) {
    const file = fresh(rendered, heading);
    return {
      note,
      written: file,
      file,
      expects: "absent",
      ...said(rendered.dropped),
    };
  }

  const { file, inserted } = insertUnder(existing.text, rendered.body, heading);
  return {
    note,
    written: inserted,
    file,
    expects: existing.snapshot,
    ...said(rendered.dropped),
  };
}

/** A note as this delivery writes it where there is none. */
function fresh(rendered: Note, heading?: string): string {
  return fileOf(
    rendered.frontmatter,
    insertUnder("", rendered.body, heading).file,
  );
}

function render(wiring: Wiring, delivery: Delivery, note: Contained): Note {
  return renderNote(
    wiring.renderers,
    delivery,
    { directory: within(note), assets: assetNames(delivery.assets) },
    {
      conversion: conversionOf(delivery.arguments),
      frontmatter: frontmatterModeOf(delivery.arguments, wiring.frontmatter),
      hashtags: hashtagsOf(delivery.arguments, wiring.hashtags),
      triggerTags: triggerTagsOf(delivery.arguments),
    },
  );
}

/** Absent rather than `undefined`, so a composition that lost nothing has no field for it. */
function said(dropped: string | undefined): { dropped?: string } {
  return dropped === undefined ? {} : { dropped };
}

/**
 * The folder the note is in as the *vault* names it, which is what a renderer
 * is told. The absolute path is this adapter's business and stays here: a note
 * carrying `/var/lib/notemap/vaults/…` would be carrying the daemon's
 * filesystem into somebody's vault.
 */
function within(note: Contained): string {
  return note.relative.split("/").slice(0, -1).join("/");
}

/** A file inside the root, or a refusal that names what was wrong with the path. */
async function locate(realRoot: string, target: string): Promise<Contained> {
  const contained = await contain(realRoot, target);
  if (contained.kind === "refused") throw new Refused(contained.detail);
  if (contained.path.relative === "") {
    throw new Refused(`${target} names the destination itself`);
  }
  return contained.path;
}

async function found(path: string): Promise<"file" | "folder" | undefined> {
  try {
    return (await stat(path)).isDirectory() ? "folder" : "file";
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw cause;
  }
}

function folderRefusal(note: Contained): Refused {
  return new Refused(`${note.relative} is a folder, not a note`);
}

type Unreachable = { readonly kind: "unreachable"; readonly detail: string };

function unreachable(detail: string): Unreachable {
  return { kind: "unreachable", detail };
}

/**
 * What a throw from the middle of a delivery means. Anything about the *target*
 * — a traversal, a file that is already there — is `rejected`, which is
 * abandoned on the first attempt, because retrying cannot change it.
 */
function failure(cause: unknown): DeliveryOutcome {
  if (cause instanceof Contended) return unreachable(why(cause));
  if (cause instanceof Refused || cause instanceof RenderingFailed) {
    return { kind: "rejected", detail: why(cause) };
  }

  const code = (cause as NodeJS.ErrnoException).code;
  return code !== undefined && UNREACHABLE.includes(code)
    ? unreachable(why(cause))
    : { kind: "rejected", detail: why(cause) };
}

function why(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
