import { folderContract } from "@notemap/destination-folder/testing";

import { createWebdavDestination } from "./destination";
import { destinationRow, resolverFor } from "./testing/fixture";
import { startDavServer } from "./testing/dav-server";

const ROOT = "Vault";

folderContract({
  name: "webdav",
  open: async ({ accepts, renderers, frontmatter, hashtags }) => {
    const server = await startDavServer();
    server.makeCollection(ROOT);
    const at = (path: string) => `${ROOT}/${path}`;

    return {
      kind: createWebdavDestination({
        accepts,
        credentials: resolverFor(server),
        ...(renderers === undefined ? {} : { renderers }),
      }),
      destination: destinationRow({
        root: ROOT,
        ...(frontmatter === undefined ? {} : { frontmatter }),
        ...(hashtags === undefined ? {} : { hashtags }),
      }),
      read: (path) => Promise.resolve(server.files()[at(path)]),
      bytesOf: (path) => Promise.resolve(server.bytesOf(at(path))),
      write: (path, content) => {
        server.put(at(path), content);
        return Promise.resolve();
      },
      makeFolder: (path) => {
        server.makeCollection(at(path));
        return Promise.resolve();
      },
      files: () =>
        Promise.resolve(
          Object.keys(server.files())
            .filter((path) => path.startsWith(`${ROOT}/`))
            .map((path) => path.slice(ROOT.length + 1))
            .sort(),
        ),
      close: () => server.close(),
    };
  },
});
