import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import {
  MirrorWriteFailure,
  parseMirrorRecord,
  serialiseMirrorRecord,
  type ItemId,
  type ItemMirrorRecord,
  type MirrorRecord,
  type MirrorSubject,
  type MirrorWriter,
} from "@notemap/core";

import { removeIfPresent, TEMPORARY_PREFIX, writeAtomically } from "./atomic";
import { mirrorFootprint } from "./footprint";
import {
  FIXED_KEYS,
  fixedFrontmatter,
  toYaml,
  type FrontmatterValue,
} from "./frontmatter";
import {
  destinationPathFor,
  pathsFor,
  poolSettingPathFor,
  renderingBeside,
  templatePathFor,
} from "./paths";
import {
  renderAsJson,
  type Rendering,
  type RenderingContext,
  type Renderers,
} from "./renderers";

export type FilesystemMirrorConfig = {
  /** The `pool-mirror` directory itself. Created as writes land in it. */
  readonly root: string;
  /** By payload type. A type with no renderer gets the default rendering. */
  readonly renderers?: Renderers;
};

export function createFilesystemMirrorWriter(
  config: FilesystemMirrorConfig,
): MirrorWriter {
  const renderers = config.renderers ?? {};

  return {
    write: async (record: MirrorRecord): Promise<void> => {
      if (record.kind === "destination") {
        await writeAtomically(
          destinationPathFor(config.root, record.destination.id),
          serialised(record),
        );
        return;
      }

      if (record.kind === "template") {
        await writeAtomically(
          templatePathFor(config.root, record.template.id),
          serialised(record),
        );
        return;
      }

      if (record.kind === "pool-setting") {
        await writeAtomically(
          poolSettingPathFor(config.root, record.setting),
          serialised(record),
        );
        return;
      }

      const paths = pathsFor(config.root, record);

      // Material before presentation: a renderer is host-supplied code, and a
      // bug in it must not keep material out of the mirror.
      await writeAtomically(paths.record, serialised(record));
      await writeAtomically(
        paths.rendering,
        render(renderers, record, { directory: paths.directory }),
      );
    },

    remove: async (subject: MirrorSubject): Promise<void> => {
      if (subject.kind === "destination") {
        await removeIfPresent(
          destinationPathFor(config.root, subject.destination),
        );
        return;
      }

      if (subject.kind === "template") {
        await removeIfPresent(templatePathFor(config.root, subject.template));
        return;
      }

      // Writing always writes a row, a value equal to the default included, so
      // a pool setting's record is never owed a removal: nothing enqueues one.
      if (subject.kind === "pool-setting") return;

      // A bare item id cannot give a path, so removal walks the tree instead.
      for (const record of await recordsFor(config.root, subject.item)) {
        await removeIfPresent(renderingBeside(record));
        await removeIfPresent(record);
      }
    },

    footprint: (signal) => mirrorFootprint(config.root, signal),
  };
}

/** Non-retryable, like a renderer's throw: the same state fails the same way every time. */
function unserialisable(what: string, cause: unknown): MirrorWriteFailure {
  return new MirrorWriteFailure(
    "unserialisable",
    `${what} would not serialise: ${cause instanceof Error ? cause.message : String(cause)}`,
    false,
    { cause },
  );
}

function serialised(record: MirrorRecord): string {
  try {
    return serialiseMirrorRecord(record);
  } catch (cause) {
    throw unserialisable(`the ${record.kind} record`, cause);
  }
}

function render(
  renderers: Renderers,
  record: ItemMirrorRecord,
  at: RenderingContext,
): string {
  const renderer = renderers[record.item.payload.type] ?? renderAsJson;

  let rendered: Rendering;
  try {
    rendered = renderer(record, at);
  } catch (cause) {
    // Non-retryable: it will throw identically on every attempt.
    throw new MirrorWriteFailure(
      "renderer-threw",
      `the renderer for ${record.item.payload.type} threw: ${cause instanceof Error ? cause.message : String(cause)}`,
      false,
      { cause },
    );
  }

  const entries = new Map<string, FrontmatterValue>(fixedFrontmatter(record));
  for (const [key, value] of rendered.frontmatter ?? []) {
    if (!(FIXED_KEYS as readonly string[]).includes(key))
      entries.set(key, value);
  }

  let frontmatter: string;
  try {
    frontmatter = toYaml(entries);
  } catch (cause) {
    throw unserialisable(`the rendering of ${record.item.id}`, cause);
  }

  return `${frontmatter}\n${rendered.body}`;
}

/**
 * Every record file in the tree that is about this item, matched on the id
 * inside it. A filename cannot be turned back into an id, and matching on the
 * name alone would delete `a-b`'s files when asked to remove `b`.
 *
 * A file that will not parse is left alone: nothing can say whose it is, and
 * deleting it on suspicion is worse than leaving debris for verify to report.
 */
async function recordsFor(
  root: string,
  item: ItemId,
): Promise<readonly string[]> {
  let entries;
  try {
    entries = await readdir(root, { recursive: true, withFileTypes: true });
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw cause;
  }

  const matched: string[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    if (entry.name.startsWith(TEMPORARY_PREFIX)) continue;

    const path = join(entry.parentPath, entry.name);
    try {
      const record = parseMirrorRecord(await readFile(path, "utf8"));
      if (record.kind === "item" && record.item.id === item) matched.push(path);
    } catch {
      continue;
    }
  }

  return matched;
}
