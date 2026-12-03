import { spawnSync } from "node:child_process";

/**
 * OpenTUI names the native package of every platform it runs on, and
 * `--compile` would resolve them all; only the target's is installed.
 */
const PLATFORMS = [
  "darwin-x64",
  "darwin-arm64",
  "linux-x64",
  "linux-x64-musl",
  "linux-arm64",
  "linux-arm64-musl",
  "win32-x64",
  "win32-arm64",
];

const target = process.argv[2] ?? `${process.platform}-${process.arch}`;
const outfile = process.argv[3] ?? "dist/notemap";
const externals = PLATFORMS.filter((one) => one !== target).flatMap((one) => [
  "--external",
  `@opentui/core-${one}`,
]);

const built = spawnSync(
  "bun",
  ["build", "--compile", "src/main.ts", "--outfile", outfile, ...externals],
  { stdio: "inherit" },
);
process.exit(built.status ?? 1);
