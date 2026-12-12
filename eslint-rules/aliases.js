import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/**
 * What a `package.json` `imports` value reaches: a pattern covers the folder
 * before its `*`, any other string is one path, and a condition is followed
 * through `import` then `default`. A value of any other shape covers nothing.
 */
function targetOf(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(targetOf).find(Boolean);
  if (typeof value === "object" && value !== null) {
    return targetOf(value["import"] ?? value["default"]);
  }
  return undefined;
}

export function aliasTargets(packageDir, imports) {
  const folders = [];
  const files = [];
  for (const value of Object.values(imports ?? {})) {
    const target = targetOf(value);
    if (target === undefined) continue;
    const star = target.indexOf("*");
    if (star === -1) {
      files.push(resolve(packageDir, target));
      continue;
    }
    const before = target.slice(0, star);
    folders.push(
      resolve(packageDir, before.endsWith("/") ? before : dirname(before)),
    );
  }
  return { folders, files };
}

function workspaceDirs(root) {
  const text = readFileSync(join(root, "pnpm-workspace.yaml"), "utf8");
  const listed =
    text.match(/^packages:\s*\n((?:[ \t]+-[^\n]*\n?)+)/m)?.[1] ?? "";
  const patterns = [...listed.matchAll(/-\s*["']?([^"'\s]+)["']?/g)].map(
    (m) => m[1],
  );
  return patterns.flatMap((pattern) => {
    if (!pattern.endsWith("/*")) return [resolve(root, pattern)];
    const parent = resolve(root, pattern.slice(0, -2));
    return existsSync(parent)
      ? readdirSync(parent, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => join(parent, entry.name))
      : [];
  });
}

/** Every workspace package with an `imports` field, with the folders and files it aliases. */
export function workspaceAliases(root) {
  return workspaceDirs(root).flatMap((dir) => {
    const manifest = join(dir, "package.json");
    if (!existsSync(manifest)) return [];
    const { imports } = JSON.parse(readFileSync(manifest, "utf8"));
    return imports === undefined
      ? []
      : [{ dir, ...aliasTargets(dir, imports) }];
  });
}
