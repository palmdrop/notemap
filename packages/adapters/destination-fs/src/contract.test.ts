import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { folderContract } from "@notemap/destination-folder/testing";

import { createFilesystemDestination } from "./destination";
import { destinationRow, filesUnder, root } from "./testing/fixture";

const PATHS = { home: "/home/someone", relativeTo: "/srv/notemap" };

async function held(path: string): Promise<Buffer | undefined> {
  try {
    return await readFile(path);
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw cause;
  }
}

folderContract({
  name: "filesystem",
  unmet: [
    "moves on where the derived name is taken between the read and the write",
    "writes nothing, assets included, where a retry finds its own note",
  ],
  open: async ({ accepts, renderers, frontmatter, hashtags }) => {
    const made = root();
    await mkdir(made.path, { recursive: true });
    const at = (path: string) => join(made.path, path);

    return {
      kind: createFilesystemDestination({
        accepts,
        paths: PATHS,
        ...(renderers === undefined ? {} : { renderers }),
      }),
      destination: destinationRow({
        root: made.path,
        ...(frontmatter === undefined ? {} : { frontmatter }),
        ...(hashtags === undefined ? {} : { hashtags }),
      }),
      read: async (path) => (await held(at(path)))?.toString("utf8"),
      bytesOf: async (path) => {
        const bytes = await held(at(path));
        return bytes === undefined ? undefined : new Uint8Array(bytes);
      },
      write: async (path, content) => {
        await mkdir(dirname(at(path)), { recursive: true });
        await writeFile(at(path), content);
      },
      makeFolder: async (path) => {
        await mkdir(at(path), { recursive: true });
      },
      files: () => filesUnder(made.path),
      close: () => {
        made.cleanup();
        return Promise.resolve();
      },
    };
  },
});
