/** A vault with folders to walk, and the way into it, for the files that drive the form by keys. */
import { asked } from "$testing/pool";

import {
  answered,
  ASKABLE,
  capability,
  describes,
  serving,
} from "../process.fixture";
import { asks, marks, offers, press, type } from "./form.fixture";

/** A vault with a folder in a folder, a note at the top, and headings in the notes. */
export const TREE: Record<string, readonly Record<string, unknown>[]> = {
  "": [
    { label: "projects", scope: "projects" },
    { label: "todo.md", value: "todo.md" },
  ],
  projects: [
    { label: "notemap", scope: "projects/notemap" },
    { label: "shell.md", value: "projects/shell.md" },
  ],
  "projects/notemap": [{ label: "keys.md", value: "projects/notemap/keys.md" }],
};
const HEADINGS: Record<string, readonly string[]> = {
  "todo.md": ["Next", "Soon"],
  "projects/shell.md": ["Open"],
};

const PLAIN = capability("create-or-append", {
  path: { ...ASKABLE, title: "place", "x-notemap-path": true },
  heading: {
    ...ASKABLE,
    title: "under",
    "x-notemap-candidates-given": ["path"],
  },
  at: { type: "string", enum: ["first", "last"], default: "last" },
  folder: { type: "string", enum: ["create", "require"], default: "create" },
});

export function vault(more: Parameters<typeof serving>[0] = {}) {
  return serving({
    description: describes(PLAIN),
    candidates: (wanted) =>
      wanted.get("field") === "heading"
        ? answered(
            (HEADINGS[wanted.get("given[path]") ?? ""] ?? []).map((one) => ({
              label: `## ${one}`,
              value: one,
            })),
          )
        : answered(TREE[wanted.get("scope") ?? ""] ?? []),
    ...more,
  });
}

export const sent = () =>
  asked().filter((one) => one === "POST /v1/items/one/route");

/** The destination taken, from the line. */
export async function toThe(destination = "Vault"): Promise<void> {
  await asks("where");
  await offers(destination);
  await type(destination.slice(0, 3));
  await marks(destination);
  await press("Enter");
}
