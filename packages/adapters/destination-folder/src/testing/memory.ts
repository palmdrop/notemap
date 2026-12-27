import type {
  Destination,
  DestinationKindAdapter,
  DestinationKindName,
} from "@notemap/core";
import { capabilitiesFor } from "@notemap/output-markdown";

import { deliverThrough, previewThrough } from "../delivering";
import type { Found, Located, Medium } from "../delivering";
import { Refused } from "../errors";
import { wiringOf } from "../note";
import { at, VAULT } from "./builders";
import type { Folder, FolderOptions } from "./folder";

type Entry =
  | {
      readonly kind: "file";
      readonly bytes: Uint8Array;
      readonly version: number;
    }
  | { readonly kind: "folder" };

/** A folder of notes held in a map, keyed by the path relative to its root. */
class MemoryFolder {
  readonly #entries = new Map<string, Entry>([["", { kind: "folder" }]]);
  #versions = 0;

  get(path: string): Entry | undefined {
    return this.#entries.get(path);
  }

  /** Every file, relative to the root, sorted. */
  files(): readonly string[] {
    return [...this.#entries]
      .filter(([, entry]) => entry.kind === "file")
      .map(([path]) => path)
      .sort();
  }

  makeFolder(path: string): void {
    const segments = path.split("/");
    for (let depth = 1; depth <= segments.length; depth += 1) {
      const folder = segments.slice(0, depth).join("/");
      const there = this.#entries.get(folder);
      if (there?.kind === "file") throw new Error(`${folder} is a file`);
      if (there === undefined) this.#entries.set(folder, { kind: "folder" });
    }
  }

  put(path: string, content: string | Uint8Array): void {
    const above = path.split("/").slice(0, -1).join("/");
    if (above !== "") this.makeFolder(above);
    if (this.#entries.get(path)?.kind === "folder") {
      throw new Error(`${path} is a folder`);
    }

    this.#versions += 1;
    this.#entries.set(path, {
      kind: "file",
      bytes:
        typeof content === "string"
          ? new TextEncoder().encode(content)
          : content,
      version: this.#versions,
    });
  }
}

type Path = Located;

function memoryMedium(folder: MemoryFolder): Medium<Path, number> {
  const file = (path: Path) => {
    const entry = folder.get(path.relative);
    if (entry?.kind === "folder") {
      throw new Error(`${path.relative} is a folder, and cannot be read`);
    }
    return entry;
  };

  return {
    locate: (target) => {
      const relative = contained(target);
      return relative === undefined
        ? Promise.reject(new Refused(`${target} is outside the destination`))
        : Promise.resolve({ relative });
    },
    child: (parent, name) => ({
      relative: parent.relative === "" ? name : `${parent.relative}/${name}`,
    }),
    parent: (path) => ({
      relative: path.relative.split("/").slice(0, -1).join("/"),
    }),

    look: (path) => {
      const entry = folder.get(path.relative);
      const found: Found | undefined =
        entry === undefined
          ? undefined
          : entry.kind === "folder"
            ? { kind: "folder" }
            : { kind: "file", bytes: entry.bytes.byteLength };
      return Promise.resolve(found);
    },
    read: async (path) => {
      const entry = file(path);
      return entry === undefined
        ? undefined
        : {
            text: new TextDecoder().decode(entry.bytes),
            version: entry.version,
          };
    },
    open: async (path) => {
      const entry = file(path);
      return entry === undefined
        ? undefined
        : (async function* () {
            yield entry.bytes;
          })();
    },

    create: async (path, contents) => {
      const held = await collected(contents);
      if (folder.get(path.relative) !== undefined) return "taken";
      folder.put(path.relative, held);
      return "written";
    },
    replace: (path, contents, version) => {
      if (file(path)?.version !== version) return Promise.resolve("changed");
      folder.put(path.relative, contents);
      return Promise.resolve("written");
    },
  };
}

/** Absent where `target` climbs out of the root. */
function contained(target: string): string | undefined {
  if (target.startsWith("/")) return undefined;

  const stack: string[] = [];
  for (const segment of target.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (stack.length === 0) return undefined;
      stack.pop();
      continue;
    }
    stack.push(segment);
  }
  return stack.join("/");
}

async function collected(
  contents: string | AsyncIterable<Uint8Array>,
): Promise<Uint8Array> {
  if (typeof contents === "string") return new TextEncoder().encode(contents);

  const chunks: Uint8Array[] = [];
  for await (const chunk of contents) chunks.push(chunk);
  return new Uint8Array(chunks.flatMap((chunk) => [...chunk]));
}

const MEMORY = "memory" as DestinationKindName;

function memoryKind(
  folder: MemoryFolder,
  options: FolderOptions,
): DestinationKindAdapter {
  const wiring = wiringOf(options.renderers ?? {}, options);

  return {
    name: MEMORY,
    label: "memory",
    unit: "file",
    form: "folder",
    settingsSchema: { type: "object" },
    describe: () =>
      Promise.resolve({
        capabilities: capabilitiesFor({
          accepts: options.accepts,
          browsable: false,
        }),
      }),
    deliver: (_destination, delivery, signal) =>
      deliverThrough(memoryMedium(folder), wiring, delivery, signal),
    preview: (_destination, delivery, signal) =>
      previewThrough(memoryMedium(folder), wiring, delivery, signal),
  };
}

/** The contract's view of a memory folder. */
export function memoryFolder(options: FolderOptions): Folder {
  const folder = new MemoryFolder();
  const destination: Destination = {
    id: VAULT,
    name: "Vault",
    kind: MEMORY,
    settings: {},
    createdAt: at("2026-08-11T09:00:00.000Z"),
    modifiedAt: at("2026-08-11T09:00:00.000Z"),
  };
  const bytesOf = (path: string) => {
    const entry = folder.get(path);
    return entry?.kind === "file" ? entry.bytes : undefined;
  };

  return {
    kind: memoryKind(folder, options),
    destination,
    read: (path) => {
      const bytes = bytesOf(path);
      return Promise.resolve(
        bytes === undefined ? undefined : new TextDecoder().decode(bytes),
      );
    },
    bytesOf: (path) => Promise.resolve(bytesOf(path)),
    write: (path, content) => Promise.resolve(folder.put(path, content)),
    makeFolder: (path) => Promise.resolve(folder.makeFolder(path)),
    files: () => Promise.resolve(folder.files()),
    close: () => Promise.resolve(),
  };
}
