import {
  chmod,
  lstat,
  mkdir,
  readFile,
  stat,
  symlink,
  utimes,
  writeFile,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";

import { Rejected, Unusable } from "@notemap/core";
import type {
  DeliveredOutput,
  Delivery,
  DeliveryOutcome,
  DestinationDescriptor,
  JsonObject,
  PayloadTypeName,
} from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import { createFilesystemDestination } from "./destination";
import type { HostPaths } from "./paths";

/**
 * Whose home a `~` root means and where a relative one starts. The host says,
 * so no test reads the machine's, and none has to change its own.
 */
const PATHS = { home: "/home/someone", relativeTo: "/srv/notemap" };
import { linkTo, PLACE_ASSETS, type Renderer } from "@notemap/output-markdown";
import {
  bytes,
  delivery,
  deliveredAsset,
  destinationRow,
  filesUnder,
  root,
  TEXT,
} from "./testing/fixture";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const renderText: Renderer = (each) => ({
  body: `${String(each.payload.content["text"] ?? "")}\n`,
});

/** Links every asset it was handed, so the names they landed under are visible. */
const renderWithAssets: Renderer = (each, where) => ({
  body: [...where.assets.values()]
    .map((name) => `![](${linkTo(name)})`)
    .join("\n"),
});

/**
 * The kind, with one destination row already bound to it. The row is a
 * parameter of every call, so the tests hold it once here rather than at each.
 */
type Bound = {
  describe(): Promise<DestinationDescriptor>;
  deliver(delivery: Delivery, signal?: AbortSignal): Promise<DeliveryOutcome>;
  preview(delivery: Delivery): Promise<DeliveredOutput>;
  probe(): Promise<void>;
};

type Vault = {
  readonly path: string;
  readonly destination: Bound;
};

function bind(
  path: string,
  accepts: readonly PayloadTypeName[],
  renderers: Record<string, Renderer>,
  reserved: readonly string[] = [],
  settings: Settings = {},
  paths: HostPaths = PATHS,
): Bound {
  const kind = createFilesystemDestination({
    renderers,
    accepts,
    reserved,
    paths,
  });
  const row = destinationRow({ root: path, ...settings });

  return {
    describe: () => kind.describe(row),
    deliver: (each, signal) => kind.deliver(row, each, signal),
    preview: (each) =>
      kind.preview?.(row, each) ??
      Promise.reject(new Error("the kind offers no preview")),
    probe: () => kind.probe?.(row) ?? Promise.resolve(),
  };
}

/** The destination's own settings; absent is what a vault that never set one gets. */
type Settings = { frontmatter?: string; hashtags?: boolean };

async function vault(
  renderers: Record<string, Renderer> = {},
  settings: Settings = {},
): Promise<Vault> {
  const made = root();
  cleanups.push(made.cleanup);
  await mkdir(made.path, { recursive: true });

  return {
    path: made.path,
    destination: bind(
      made.path,
      [TEXT, "image" as PayloadTypeName],
      renderers,
      [],
      settings,
    ),
  };
}

async function noVault(): Promise<Vault> {
  const made = root();
  cleanups.push(made.cleanup);

  return { path: made.path, destination: bind(made.path, [TEXT], {}) };
}

describe("what it says it can do", () => {
  it("declares all four capabilities over the payload types it was given", async () => {
    const { destination } = await vault();
    const described = await destination.describe();

    expect(described.capabilities.map((each) => each.name)).toEqual([
      "create-or-append",
      "create",
      "append",
      "place-assets",
    ]);
    expect(described.capabilities[3]?.argumentsSchema).toMatchObject({
      "x-notemap-carries": "assets",
    });
    expect(described.capabilities[0]?.accepts).toEqual([TEXT, "image"]);
    expect(described.capabilities[2]?.argumentsSchema).toMatchObject({
      required: ["path"],
    });
  });

  it("asks nothing of create-or-append, and offers candidates for its path and, given the path, its heading", async () => {
    const { destination } = await vault();
    const described = await destination.describe();
    const schema = described.capabilities[0]?.argumentsSchema as JsonObject;

    expect(schema["required"]).toBeUndefined();
    expect(schema["properties"]).toMatchObject({
      path: { "x-notemap-candidates": true },
      heading: {
        "x-notemap-candidates": true,
        "x-notemap-candidates-given": ["path"],
      },
    });
  });

  it("splits create's path into its folders and its leaf", async () => {
    const { destination } = await vault();
    const described = await destination.describe();

    expect(described.capabilities[1]?.argumentsSchema).toMatchObject({
      properties: {
        directory: { "x-notemap-path": "folders" },
        filename: { "x-notemap-path": "leaf" },
      },
    });
    expect(described.capabilities[2]?.argumentsSchema).toMatchObject({
      properties: { path: { "x-notemap-path": true } },
    });
  });

  /** The schema used to demand a folder the adapter has always read as the root. */
  it("no longer requires create's directory", async () => {
    const { destination } = await vault();
    const described = await destination.describe();

    expect(described.capabilities[1]?.argumentsSchema).not.toHaveProperty(
      "required",
    );
  });
});

describe("nothing escapes the root", () => {
  const outside = [
    { directory: "..", filename: "escaped.md" },
    { directory: "inbox/../..", filename: "escaped.md" },
    { directory: "/tmp", filename: "escaped.md" },
    { directory: "", filename: "../escaped.md" },
  ];

  it.each(outside)("refuses %o and writes nothing", async (args) => {
    const { path, destination } = await vault({ text: renderText });

    const outcome = await destination.deliver(delivery({ arguments: args }));

    expect(outcome.kind).toBe("rejected");
    expect(await filesUnder(path)).toEqual([]);
    expect(await filesUnder(join(path, ".."))).toEqual([]);
  });

  it("refuses arguments that leave through a symlink", async () => {
    const { path, destination } = await vault({ text: renderText });
    const elsewhere = join(path, "..", "elsewhere");
    await mkdir(elsewhere, { recursive: true });
    await symlink(elsewhere, join(path, "escape"));

    const outcome = await destination.deliver(
      delivery({ arguments: { directory: "escape", filename: "a.md" } }),
    );

    expect(outcome.kind).toBe("rejected");
    expect(await filesUnder(elsewhere)).toEqual([]);
  });
});

describe("appending to a file", () => {
  it("writes through a symlink inside the vault rather than replacing it", async () => {
    const { path, destination } = await vault({ text: renderText });
    await mkdir(join(path, "days"), { recursive: true });
    await writeFile(join(path, "days", "monday.md"), "# Monday\n");
    await symlink(join(path, "days", "monday.md"), join(path, "daily.md"));

    await destination.deliver(
      delivery({
        capability: "append",
        arguments: { path: "daily.md" },
      }),
    );

    // The real file got it, and the link is still a link.
    expect(await readFile(join(path, "days", "monday.md"), "utf8")).toBe(
      "# Monday\n\na thought\n",
    );
    expect((await lstat(join(path, "daily.md"))).isSymbolicLink()).toBe(true);
  });
});

describe("a note somebody else writes while a delivery is under way", () => {
  /**
   * An asset is opened after the note was read and before it is written, so
   * one whose opening edits the note is somebody saving in between.
   */
  function meanwhile(edit: () => Promise<void>) {
    const asset = deliveredAsset("photo", "photo.png", bytes("PNG"));
    return {
      ...asset,
      open: async (signal?: AbortSignal) => {
        await edit();
        return asset.open(signal);
      },
    };
  }

  const appended = (assets: readonly ReturnType<typeof meanwhile>[] = []) =>
    delivery({
      capability: "append",
      arguments: { path: "daily.md", heading: "Notes" },
      assets,
    });

  it("is not overwritten: the delivery is retried against what they wrote", async () => {
    const { path, destination } = await vault({ text: renderText });
    const note = join(path, "daily.md");
    await writeFile(note, "## Notes\n\nmine\n");

    const outcome = await destination.deliver(
      appended([
        meanwhile(() => writeFile(note, "## Notes\n\nmine, edited\n")),
      ]),
    );

    expect(outcome).toMatchObject({ kind: "unreachable" });
    expect((outcome as { detail: string }).detail).toContain(
      "daily.md changed after it was read",
    );
    expect(await readFile(note, "utf8")).toBe("## Notes\n\nmine, edited\n");

    expect(await destination.deliver(appended())).toMatchObject({
      kind: "delivered",
    });
    expect(await readFile(note, "utf8")).toBe(
      "## Notes\n\nmine, edited\n\na thought\n",
    );
  });

  it("notices an edit that kept the note's size", async () => {
    const { path, destination } = await vault({ text: renderText });
    const note = join(path, "daily.md");
    await writeFile(note, "## Notes\n\nmine\n");
    const before = await stat(note);

    const outcome = await destination.deliver(
      appended([
        meanwhile(async () => {
          await writeFile(note, "## Notes\n\nMINE\n");
          await utimes(note, before.atime, new Date(before.mtimeMs + 5_000));
        }),
      ]),
    );

    expect(outcome).toMatchObject({ kind: "unreachable" });
    expect(await readFile(note, "utf8")).toBe("## Notes\n\nMINE\n");
  });

  it("is not overwritten where it appeared after the delivery found none", async () => {
    const { path, destination } = await vault({ text: renderText });
    const note = join(path, "daily.md");

    const outcome = await destination.deliver(
      appended([meanwhile(() => writeFile(note, "theirs\n"))]),
    );

    expect(outcome).toMatchObject({ kind: "unreachable" });
    expect((outcome as { detail: string }).detail).toContain(
      "daily.md appeared after it was read",
    );
    expect(await readFile(note, "utf8")).toBe("theirs\n");
  });
});

describe("assets", () => {
  it("flattens an asset filename that is a path out of the destination", async () => {
    const { path, destination } = await vault({ image: renderWithAssets });

    await destination.deliver(
      delivery({
        type: "image" as PayloadTypeName,
        arguments: { directory: "", filename: "a.md" },
        assets: [deliveredAsset("one", "../../authorized_keys", bytes("ours"))],
      }),
    );

    expect(await filesUnder(path)).toEqual([
      "a.md",
      "authorized_keys-00000000",
    ]);
    expect(await filesUnder(join(path, ".."))).toEqual([
      "vault/a.md",
      "vault/authorized_keys-00000000",
    ]);
  });
});

describe("a root that is not there", () => {
  it("is unreachable, so the delivery is retried rather than given up on", async () => {
    const { destination } = await noVault();

    expect(await destination.deliver(delivery())).toMatchObject({
      kind: "unreachable",
    });
  });

  it("is not created on the way past", async () => {
    const { path, destination } = await noVault();
    await destination.deliver(delivery());

    expect(await filesUnder(path)).toEqual([]);
  });
});

describe("the root a person wrote", () => {
  it("takes ~ for the home the host named, rather than a folder named ~", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    await mkdir(join(made.path, "notes"), { recursive: true });

    const destination = bind(
      "~/notes",
      [TEXT],
      { text: renderText },
      [],
      {},
      {
        ...PATHS,
        home: made.path,
      },
    );

    expect(
      await destination.deliver(
        delivery({ arguments: { directory: "", filename: "a.md" } }),
      ),
    ).toMatchObject({ kind: "delivered" });
    expect(await filesUnder(join(made.path, "notes"))).toEqual(["a.md"]);
  });

  it("resolves a relative one against where the daemon runs", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    await mkdir(made.path, { recursive: true });

    const destination = bind(
      ".",
      [TEXT],
      { text: renderText },
      [],
      {},
      {
        ...PATHS,
        relativeTo: made.path,
      },
    );

    expect(
      await destination.deliver(
        delivery({ arguments: { directory: "", filename: "a.md" } }),
      ),
    ).toMatchObject({ kind: "delivered" });
    expect(await filesUnder(made.path)).toEqual(["a.md"]);
  });
});

describe("a root that cannot be written", () => {
  it("is unreachable too: a permission bit that is fixed makes the delivery land", async () => {
    const { path, destination } = await vault({ text: renderText });
    await chmod(path, 0o500);

    const refused = await destination.deliver(
      delivery({ arguments: { directory: "inbox", filename: "a.md" } }),
    );
    expect(refused).toMatchObject({ kind: "unreachable" });

    await chmod(path, 0o700);
    expect(
      await destination.deliver(
        delivery({ arguments: { directory: "inbox", filename: "a.md" } }),
      ),
    ).toMatchObject({ kind: "delivered" });
  });
});

describe("a root that overlaps notemap's own state", () => {
  it("reports unusable where the root names reserved state exactly", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    await mkdir(made.path, { recursive: true });
    const destination = bind(made.path, [TEXT], {}, [made.path]);

    await expect(destination.describe()).rejects.toThrow(Unusable);
  });

  it("reports unusable where the root sits inside reserved state", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    const nested = join(made.path, "vault");
    await mkdir(nested, { recursive: true });
    const destination = bind(nested, [TEXT], {}, [made.path]);

    await expect(destination.describe()).rejects.toThrow(Unusable);
  });

  it("reports unusable where the root contains reserved state", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    const reserved = join(made.path, "state");
    await mkdir(reserved, { recursive: true });
    const destination = bind(made.path, [TEXT], {}, [reserved]);

    await expect(destination.describe()).rejects.toThrow(Unusable);
  });

  it("delivers nothing, refusing rather than writing into it", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    await mkdir(made.path, { recursive: true });
    const destination = bind(made.path, [TEXT], {}, [made.path]);

    const outcome = await destination.deliver(delivery());

    expect(outcome).toMatchObject({ kind: "rejected" });
    expect(await filesUnder(made.path)).toEqual([]);
  });

  it("catches a root reached through a symlink into reserved state", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    const reserved = join(made.path, "state");
    await mkdir(reserved, { recursive: true });
    const link = join(made.path, "vault");
    await symlink(reserved, link);
    const destination = bind(link, [TEXT], {}, [reserved]);

    const outcome = await destination.deliver(delivery());

    expect(outcome).toMatchObject({ kind: "rejected" });
    expect(await filesUnder(reserved)).toEqual([]);
  });

  it("catches reserved state named through a link to the root", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    const real = join(made.path, "state");
    await mkdir(real, { recursive: true });
    const reserved = join(made.path, "linked-state");
    await symlink(real, reserved);
    const destination = bind(real, [TEXT], {}, [reserved]);

    const outcome = await destination.deliver(delivery());

    expect(outcome).toMatchObject({ kind: "rejected" });
    expect(await filesUnder(real)).toEqual([]);
  });

  it("leaves an unrelated root alone", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    await mkdir(made.path, { recursive: true });
    const elsewhere = join(made.path, "..", "reserved-elsewhere");
    const destination = bind(made.path, [TEXT], {}, [elsewhere]);

    await expect(destination.describe()).resolves.toMatchObject({
      capabilities: expect.any(Array),
    });
  });
});

describe("probing a filesystem destination", () => {
  it("resolves for a root that is there and can be written to", async () => {
    const { destination } = await vault();

    await expect(destination.probe()).resolves.toBeUndefined();
  });

  it("rejects a root that is not there", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    const kind = createFilesystemDestination({ accepts: [TEXT], paths: PATHS });

    await expect(
      kind.probe?.(destinationRow({ root: join(made.path, "nowhere") })),
    ).rejects.toThrow(/is not there/);
  });

  it("rejects a root that is a file rather than a folder", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    await mkdir(made.path, { recursive: true });
    const note = join(made.path, "a-note.md");
    await writeFile(note, "not a folder\n");
    const kind = createFilesystemDestination({ accepts: [TEXT], paths: PATHS });

    await expect(kind.probe?.(destinationRow({ root: note }))).rejects.toThrow(
      /is not a directory/,
    );
  });

  /** Skipped as root, which can write anywhere: the premise fails, not the probe. */
  it.skipIf(process.getuid?.() === 0)(
    "rejects a root that cannot be written to",
    async () => {
      const made = root();
      cleanups.push(made.cleanup);
      await mkdir(made.path, { recursive: true });
      await chmod(made.path, 0o500);
      cleanups.push(() => void chmod(made.path, 0o700).catch(() => undefined));
      const kind = createFilesystemDestination({
        accepts: [TEXT],
        paths: PATHS,
      });

      await expect(
        kind.probe?.(destinationRow({ root: made.path })),
      ).rejects.toThrow(/cannot be written to/);
    },
  );

  /**
   * The sorting a delivery already does: those five errnos are the machine's,
   * and everything else — a component that is a file — is a person's to fix.
   */
  it("rejects a root whose parent is a file rather than a folder", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    await mkdir(made.path, { recursive: true });
    const note = join(made.path, "a-note.md");
    await writeFile(note, "not a folder\n");
    const kind = createFilesystemDestination({ accepts: [TEXT], paths: PATHS });

    await expect(
      kind.probe?.(destinationRow({ root: join(note, "inside") })),
    ).rejects.toThrow(Rejected);
  });

  it.skipIf(process.getuid?.() === 0)(
    "is unreachable, not rejected, where the root cannot be read at all",
    async () => {
      const made = root();
      const shut = join(made.path, "shut");
      await mkdir(join(shut, "vault"), { recursive: true });
      // Restored before the directory is removed, or the removal cannot read it.
      cleanups.push(async () => {
        await chmod(shut, 0o700).catch(() => undefined);
        made.cleanup();
      });
      await chmod(shut, 0o000);
      const kind = createFilesystemDestination({
        accepts: [TEXT],
        paths: PATHS,
      });

      const failed = await kind
        .probe?.(destinationRow({ root: join(shut, "vault") }))
        .then(() => undefined)
        .catch((cause: unknown) => cause);

      expect(failed).toBeInstanceOf(Error);
      expect(failed).not.toBeInstanceOf(Rejected);
    },
  );

  it("is unusable where the root overlaps notemap's own state", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    await mkdir(made.path, { recursive: true });
    const kind = createFilesystemDestination({
      paths: PATHS,
      accepts: [TEXT],
      reserved: [made.path],
    });

    await expect(
      kind.probe?.(destinationRow({ root: made.path })),
    ).rejects.toThrow(Unusable);
  });
});

describe("what it says it would write", () => {
  it("answers a root that is a file the way a delivery does", async () => {
    const made = root();
    cleanups.push(made.cleanup);
    await mkdir(made.path.split("/").slice(0, -1).join("/"), {
      recursive: true,
    });
    await writeFile(made.path, "a note, where a folder should be\n");
    const destination = bind(made.path, [TEXT], {});
    const each = delivery({ arguments: { directory: "", filename: "a.md" } });

    const outcome = await destination.deliver(each);
    const shown = await destination.preview(each).then(
      () => "answered",
      (cause: unknown) => cause,
    );

    // Unreachable from the delivery, so not a refusal from the preview.
    expect(outcome).toMatchObject({ kind: "unreachable" });
    expect(shown).not.toBe("answered");
    expect(shown).not.toBeInstanceOf(Rejected);
  });

  it("says a create would be refused where the name is taken", async () => {
    const { path, destination } = await vault({ text: renderText });
    await writeFile(join(path, "a.md"), "theirs\n");

    await expect(
      destination.preview(
        delivery({ arguments: { directory: "", filename: "a.md" } }),
      ),
    ).rejects.toThrow(Rejected);
  });

  it("cannot be shown against a root that is not there", async () => {
    const { destination } = await noVault();

    await expect(
      destination.preview(
        delivery({ arguments: { directory: "", filename: "a.md" } }),
      ),
    ).rejects.toThrow();
  });
});

/** An attachment whose blob is its real digest, as the pool's would be. */
function attachment(slot: string, filename: string, content: string) {
  const held = bytes(content);
  return deliveredAsset(
    slot,
    filename,
    held,
    createHash("sha256").update(held).digest("hex"),
  );
}

function placing(
  directory: string,
  attached: ReturnType<typeof attachment>[],
  folder?: "create" | "require",
): Delivery {
  return delivery({
    capability: PLACE_ASSETS,
    arguments: { directory, ...(folder === undefined ? {} : { folder }) },
    attached,
  });
}

describe("placing a capture's attachments alone", () => {
  it("does not read through a link of the same name", async () => {
    const { path, destination } = await vault();
    const outside = join(path, "..", "outside.pdf");
    await writeFile(outside, "ours");
    await symlink(outside, join(path, "paper.pdf"));

    await destination.deliver(
      placing("", [attachment("000", "paper.pdf", "ours")]),
    );

    expect(await readFile(join(path, "paper-1.pdf"), "utf8")).toBe("ours");
  });
});
