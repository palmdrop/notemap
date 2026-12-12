import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";

import { aliasTargets, workspaceAliases } from "./aliases.js";

describe("aliasTargets", () => {
  const at = (imports) => aliasTargets("/p", imports);

  it("covers the folder before a pattern's star", () => {
    assert.deepEqual(at({ "#api/*": "./src/api/*.ts" }), {
      folders: [resolve("/p/src/api")],
      files: [],
    });
    assert.deepEqual(at({ "#a/*": "./src/a/pre-*.ts" }).folders, [
      resolve("/p/src/a"),
    ]);
  });

  it("checks a value with no star as one path", () => {
    assert.deepEqual(at({ "#clock": "./src/clock.ts" }), {
      folders: [],
      files: [resolve("/p/src/clock.ts")],
    });
  });

  it("follows a condition through import, then default", () => {
    assert.deepEqual(
      at({
        "#a/*": { import: "./src/a/*.ts", default: "./src/other/*.ts" },
        "#b/*": { default: "./src/b/*.ts" },
        "#c/*": { node: { default: "./src/c/*.ts" } },
      }).folders,
      [resolve("/p/src/a"), resolve("/p/src/b")],
    );
  });

  it("skips a value with nothing to follow, and never throws", () => {
    assert.deepEqual(at({ "#x": { types: "./x.d.ts" }, "#y": 3, "#z": null }), {
      folders: [],
      files: [],
    });
    assert.deepEqual(at(undefined), { folders: [], files: [] });
  });
});

describe("workspaceAliases", () => {
  it("reads the workspace's packages that have an imports field", () => {
    const root = mkdtempSync(join(tmpdir(), "aliases-"));
    const put = (path, text) => {
      mkdirSync(join(root, path, ".."), { recursive: true });
      writeFileSync(join(root, path), text);
    };
    put(
      "pnpm-workspace.yaml",
      'packages:\n  - "apps/*"\n  - "libs/one"\nallowBuilds:\n  x: true\n',
    );
    put(
      "apps/a/package.json",
      JSON.stringify({ imports: { "#s/*": "./src/s/*.ts" } }),
    );
    put("apps/b/package.json", JSON.stringify({ name: "b" }));
    put(
      "libs/one/package.json",
      JSON.stringify({ imports: { "#t": "./src/t.ts" } }),
    );

    const found = workspaceAliases(root);
    assert.deepEqual(
      found.map(({ dir, folders, files }) => [dir, folders, files]),
      [
        [join(root, "apps/a"), [join(root, "apps/a/src/s")], []],
        [join(root, "libs/one"), [], [join(root, "libs/one/src/t.ts")]],
      ],
    );
  });
});
