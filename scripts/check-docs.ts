import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type Problem = {
  readonly file: string;
  readonly rule: string;
  readonly message: string;
};

/** Problems that predate this check and need a judgment it cannot make. Resolve one, then delete its line. */
export type Known = { readonly file: string; readonly rule: string };

export const BASELINE: readonly Known[] = [
  { file: "docs/specs/cli.md", rule: "spec-dated-aside" },
  { file: "docs/specs/client.md", rule: "spec-dated-aside" },
  { file: "docs/specs/core.md", rule: "spec-dated-aside" },
  { file: "docs/specs/http-v1.md", rule: "spec-dated-aside" },
  { file: "docs/specs/mirror.md", rule: "spec-dated-aside" },
  { file: "docs/specs/security.md", rule: "spec-dated-aside" },
  { file: "docs/specs/shell.md", rule: "spec-dated-aside" },
  { file: "docs/specs/sync.md", rule: "spec-dated-aside" },
  {
    file: "docs/reviews/editing-and-classification-2026-08-17.md",
    rule: "review-partial-fully-answered",
  },
  {
    file: "docs/reviews/frecency-ordering-2026-12-05.md",
    rule: "review-partial-fully-answered",
  },
];

const RESOLVED = /^(resolved|closed|reconciled|addressed)\b/i;

function statusOf(text: string): string | undefined {
  const line = text.match(/^\*\*Status\*\*:[ \t]*(.*)$/m);
  return line?.[1]?.replace(/<!--.*?-->/g, "").trim();
}

/** Strips fenced blocks and comments, where example headings and checkboxes are not the document's own. */
function prose(text: string): string {
  return text
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

function findingNumbers(text: string): Set<string> {
  const numbers = new Set<string>();
  for (const match of prose(text).matchAll(/^###\s+(\d+[a-z]?)\./gm)) {
    numbers.add(match[1]!);
  }
  return numbers;
}

/** Every `## Resolution` section, joined, with comments stripped; none when there is no prose in them. */
function resolutionOf(text: string): string | undefined {
  const sections: string[] = [];
  for (const match of text.matchAll(/^## Resolution\b[^\n]*\n/gm)) {
    const rest = text.slice(match.index + match[0].length);
    const next = rest.search(/^## /m);
    sections.push(next === -1 ? rest : rest.slice(0, next));
  }
  const body = prose(sections.join("\n")).trim();
  return sections.length === 0 || body === "" ? undefined : body;
}

const NUMBER = String.raw`\d+[a-z]?`;
const LIST = String.raw`${NUMBER}(?:\s*(?:,|and|&|–|-)\s*${NUMBER})*`;

function expand(list: string, into: Set<string>): void {
  if (/\d{4}/.test(list)) return;
  const [head = "", ...tail] = list.split(/\s*(?:,|and|&)\s*/);
  for (const part of [head, ...tail]) {
    const range = part.match(/^(\d+)[a-z]?\s*[–-]\s*(\d+)[a-z]?$/);
    if (range) {
      const [from, to] = [Number(range[1]), Number(range[2])];
      for (let n = from; n <= to && to - from < 100; n++) into.add(String(n));
    } else {
      into.add(part.trim());
    }
  }
}

const UNSETTLED = /^\W*(still open|unverified|open)\b/i;

/** The finding numbers a Resolution answers, and those it labels Still open or Unverified. */
function entriesOf(resolution: string): {
  readonly answered: Set<string>;
  readonly unsettled: Set<string>;
} {
  const answered = new Set<string>();
  const unsettled = new Set<string>();
  const entry = new RegExp(
    String.raw`^[ \t]*(?:[-*][ \t]+)?(?:\*\*)?(${LIST})(?:\.|:|\*\*)(.*)$`,
    "gm",
  );
  for (const match of resolution.matchAll(entry)) {
    expand(match[1]!, UNSETTLED.test(match[2]!) ? unsettled : answered);
  }

  const prosy = /\((\d+[a-z]?)\)(?:\s*[–-]\s*\((\d+[a-z]?)\))?/g;
  for (const match of resolution.matchAll(prosy)) {
    expand(match[2] ? `${match[1]}–${match[2]}` : match[1]!, answered);
  }
  return { answered, unsettled };
}

export function checkReview(file: string, text: string): Problem[] {
  const status = statusOf(text);
  if (status === undefined) return [];
  const findings = findingNumbers(text);
  if (findings.size === 0) return [];
  const resolution = resolutionOf(text);
  const problems: Problem[] = [];
  const say = (rule: string, message: string) =>
    problems.push({ file, rule, message });

  const { answered, unsettled } =
    resolution === undefined
      ? { answered: new Set<string>(), unsettled: new Set<string>() }
      : entriesOf(resolution);

  if (RESOLVED.test(status)) {
    if (resolution === undefined) {
      say(
        "review-resolved-without-resolution",
        "Status says the findings are taken, and there is no `## Resolution` section, or it holds only a comment",
      );
    } else if (unsettled.size > 0) {
      say(
        "review-resolved-with-unsettled-entries",
        `Status says Resolved, and the Resolution leaves ${[...unsettled].join(", ")} Still open or Unverified`,
      );
    }
  }

  if (/^partially\b/i.test(status)) {
    if (resolution === undefined) {
      say(
        "review-partial-without-resolution",
        "Status says Partially addressed, and there is no `## Resolution` section, or it holds only a comment",
      );
    } else if (
      unsettled.size === 0 &&
      [...findings].every((number) => answered.has(number))
    ) {
      say(
        "review-partial-fully-answered",
        "Status says Partially addressed, and every finding is answered with no entry Still open or Unverified",
      );
    }
  }

  if (
    /^open\b/i.test(status) &&
    resolution !== undefined &&
    unsettled.size === 0 &&
    [...findings].every((number) => answered.has(number))
  ) {
    say(
      "review-open-but-fully-resolved",
      "the Resolution answers every finding, and Status still says Open",
    );
  }
  return problems;
}

export function checkPlan(file: string, text: string): Problem[] {
  const status = statusOf(text);
  if (status === undefined || !/^done\b/i.test(status)) return [];
  const open = prose(text).match(/^[ \t]*[-*] \[ \]/gm)?.length ?? 0;
  if (open === 0) return [];
  return [
    {
      file,
      rule: "plan-done-with-open-tasks",
      message: `Status is Done and ${open} task${open === 1 ? " is" : "s are"} still \`- [ ]\``,
    },
  ];
}

const CLOSED = {
  plans: /^(done|invalid)\b/i,
  reviews: RESOLVED,
} as const;

/** A closed plan or review sits in its folder's `done/`, and an open one does not. */
export function checkPlacement(
  file: string,
  kind: keyof typeof CLOSED,
  text: string,
): Problem[] {
  const closed = CLOSED[kind].test(statusOf(text) ?? "");
  const filed = file.startsWith(`docs/${kind}/done/`);
  if (closed && !filed) {
    return [
      {
        file,
        rule: "closed-outside-done",
        message: `Status is closed; move it to docs/${kind}/done/ and rewrite the links to it`,
      },
    ];
  }
  if (!closed && filed) {
    return [
      {
        file,
        rule: "open-in-done",
        message: `Status is not closed, and the file is in docs/${kind}/done/`,
      },
    ];
  }
  return [];
}

/** The prose where a date is history: outside code, the header, Prior decisions and Open questions. */
function datedProse(text: string): string {
  return prose(text)
    .replace(
      /^## (?:Prior decisions|Open questions)\b[\s\S]*?(?=^## |(?![\s\S]))/gm,
      "",
    )
    .replace(/`[^`\n]*`/g, "")
    .replace(/^\*\*(?:Last updated|Date)\*\*:.*$/gm, "");
}

export function checkSpec(file: string, text: string): Problem[] {
  const problems: Problem[] = [];
  if (/^(\*\*Shipped\*\*:|\*\*Shipped:\*\*|Shipped:)/m.test(prose(text))) {
    problems.push({
      file,
      rule: "spec-shipped-list",
      message:
        "a spec describes the system as it is; what shipped is git history, not a Shipped list",
    });
  }
  const dates = datedProse(text).match(/\b20\d\d-\d\d-\d\d\b/g)?.length ?? 0;
  if (dates > 0) {
    problems.push({
      file,
      rule: "spec-dated-aside",
      message: `${dates} date${dates === 1 ? "" : "s"} in the prose; a spec states the design as it is, undated, and a fact that needs a date names a release`,
    });
  }
  return problems;
}

/** Every package has a row in AGENTS.md's map, and every row names a package and a file that exist. */
export function checkMap(
  agents: string,
  packages: readonly string[],
  exists: (path: string) => boolean,
): Problem[] {
  const file = "AGENTS.md";
  const section = agents.match(/^## Map\n([\s\S]*?)(?=^## )/m)?.[1];
  if (section === undefined) {
    return [
      { file, rule: "map-missing", message: "there is no `## Map` section" },
    ];
  }
  const rows = [
    ...section.matchAll(/^\|\s*`([^`]+)`\s*\|.*\|\s*`([^`]+)`\s*\|\s*$/gm),
  ].map((match) => ({ dir: match[1]!, start: match[2]! }));
  const problems: Problem[] = [];
  const say = (rule: string, message: string) =>
    problems.push({ file, rule, message });
  for (const dir of packages) {
    if (!rows.some((row) => row.dir === dir)) {
      say("map-missing-package", `${dir} has no row in the map`);
    }
  }
  for (const { dir, start } of rows) {
    if (!packages.includes(dir)) {
      say("map-stale-row", `${dir} is not a package`);
    } else if (!exists(`${dir}/src/${start}`)) {
      say("map-stale-row", `${dir}/src/${start} does not exist`);
    }
  }
  return problems;
}

/** Every directory holding a `package.json` under `apps/`, `packages/` and `tests/`, two levels deep at most. */
function packagesIn(root: string): string[] {
  const below = (folder: string, depth: number): string[] =>
    !existsSync(join(root, folder))
      ? []
      : readdirSync(join(root, folder), { withFileTypes: true })
          .filter(
            (entry) => entry.isDirectory() && entry.name !== "node_modules",
          )
          .flatMap((entry) => {
            const path = `${folder}/${entry.name}`;
            if (existsSync(join(root, path, "package.json"))) return [path];
            return depth > 1 ? below(path, depth - 1) : [];
          });
  return ["apps", "packages", "tests"]
    .flatMap((folder) => below(folder, 2))
    .sort();
}

export function checkAdrNumbers(files: readonly string[]): Problem[] {
  const byNumber = new Map<string, string[]>();
  for (const file of files) {
    const number = file
      .split("/")
      .at(-1)
      ?.match(/^(\d+)-/)?.[1];
    if (number === undefined) continue;
    byNumber.set(number, [...(byNumber.get(number) ?? []), file]);
  }
  return [...byNumber]
    .filter(([, shared]) => shared.length > 1)
    .flatMap(([number, shared]) =>
      shared.map((file) => ({
        file,
        rule: "adr-duplicate-number",
        message: `ADR number ${number} is shared by ${shared.join(", ")}`,
      })),
    );
}

/** `docs/specs/{core,shell}.md` names two files. */
function expandBraces(path: string): string[] {
  const group = path.match(/\{([^{}]+)\}/);
  if (!group) return [path];
  return group[1]!
    .split(",")
    .flatMap((part) => expandBraces(path.replace(group[0], part.trim())));
}

/** A heading's anchor as GitHub writes it: markup dropped, lowercased, punctuation gone, each space a hyphen. */
function slug(heading: string): string {
  return heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[*`]/g, "")
    .replace(/(^|[^\p{L}\p{N}])_+|_+(?=[^\p{L}\p{N}_]|$)/gu, "$1")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\p{Pc} -]/gu, "")
    .replace(/ /g, "-");
}

/** Every anchor a markdown file offers: its headings, numbered as GitHub numbers repeats, and any `id` or `name` set by hand. */
export function anchorsOf(text: string): Set<string> {
  const anchors = new Set<string>();
  const seen = new Map<string, number>();
  for (const match of prose(text).matchAll(
    /^#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/gm,
  )) {
    const base = slug(match[1]!);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }
  for (const match of text.matchAll(/<a\s[^>]*(?:id|name)="([^"]+)"/g)) {
    anchors.add(match[1]!);
  }
  return anchors;
}

export function checkLinks(
  file: string,
  text: string,
  exists: (path: string) => boolean,
  root: string,
  anchors?: (path: string) => ReadonlySet<string> | undefined,
): Problem[] {
  const problems: Problem[] = [];
  const body = prose(text);
  for (const match of body.matchAll(
    /`(docs\/(?:plans|adr|reviews|specs)\/[^`<>*\s]+?\.md)`/g,
  )) {
    for (const path of expandBraces(match[1]!)) {
      if (!exists(resolve(root, path))) {
        problems.push({
          file,
          rule: "broken-link",
          message: `names ${path}, which does not exist`,
        });
      }
    }
  }
  for (const match of body.matchAll(
    /\]\((?!https?:|mailto:)([^)\s#]*?\.md)?(?:#([^)\s]*))?\)/g,
  )) {
    const [, path, anchor] = match;
    if (path === undefined && anchor === undefined) continue;
    const target =
      path === undefined
        ? resolve(root, file)
        : resolve(root, dirname(file), decodeURIComponent(path));
    if (path !== undefined && !exists(target)) {
      problems.push({
        file,
        rule: "broken-link",
        message: `links to ${path}, which does not exist`,
      });
      continue;
    }
    if (anchor === undefined || anchor === "" || anchors === undefined)
      continue;
    const offered = anchors(target);
    if (offered !== undefined && !offered.has(decodeURIComponent(anchor))) {
      problems.push({
        file,
        rule: "broken-anchor",
        message: `links to ${path ?? ""}#${anchor}, a heading that does not exist`,
      });
    }
  }
  return problems;
}

/** Every numbered ADR has a row in the index, which links it by file name. */
export function checkAdrIndex(
  files: readonly string[],
  index: string | undefined,
): Problem[] {
  const file = "docs/adr/README.md";
  if (index === undefined) {
    return [
      { file, rule: "adr-index-missing", message: "there is no ADR index" },
    ];
  }
  return files
    .map((adr) => adr.split("/").at(-1)!)
    .filter((name) => /^\d+-/.test(name) && !/^0+-/.test(name))
    .filter((name) => !index.includes(`](${name})`))
    .map((name) => ({
      file,
      rule: "adr-missing-from-index",
      message: `${name} has no row`,
    }));
}

function markdownIn(root: string, folder: string): string[] {
  const dir = join(root, folder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md") && !name.startsWith("_"))
    .sort()
    .map((name) => `${folder}/${name}`);
}

/** Every markdown file below `folder`, templates aside. */
function markdownUnder(root: string, folder: string): string[] {
  const dir = join(root, folder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const path = `${folder}/${entry.name}`;
      if (entry.isDirectory()) return markdownUnder(root, path);
      return entry.name.endsWith(".md") && !entry.name.startsWith("_")
        ? [path]
        : [];
    });
}

export function checkDocs(
  root: string,
  baseline: readonly Known[] = BASELINE,
): Problem[] {
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const problems: Problem[] = [];

  for (const file of markdownUnder(root, "docs/reviews")) {
    problems.push(...checkReview(file, read(file)));
    problems.push(...checkPlacement(file, "reviews", read(file)));
  }
  for (const file of markdownUnder(root, "docs/plans")) {
    problems.push(...checkPlan(file, read(file)));
    problems.push(...checkPlacement(file, "plans", read(file)));
  }
  const adrs = readdirSync(join(root, "docs/adr"))
    .filter((name) => name.endsWith(".md"))
    .map((name) => `docs/adr/${name}`);
  problems.push(...checkAdrNumbers(adrs));
  const index = "docs/adr/README.md";
  problems.push(
    ...checkAdrIndex(
      adrs,
      existsSync(join(root, index)) ? read(index) : undefined,
    ),
  );
  if (existsSync(join(root, "AGENTS.md"))) {
    problems.push(
      ...checkMap(read("AGENTS.md"), packagesIn(root), (path) =>
        existsSync(join(root, path)),
      ),
    );
  }
  const offered = new Map<string, Set<string>>();
  const anchorsIn = (path: string) => {
    if (!path.endsWith(".md")) return undefined;
    if (!offered.has(path))
      offered.set(path, anchorsOf(readFileSync(path, "utf8")));
    return offered.get(path);
  };
  const linked = [
    ...markdownUnder(root, "docs"),
    ...["AGENTS.md", "README.md", "CONTEXT.md"].filter((file) =>
      existsSync(join(root, file)),
    ),
  ];
  for (const file of linked) {
    problems.push(...checkLinks(file, read(file), existsSync, root, anchorsIn));
  }
  const template = "docs/specs/_template.md";
  for (const file of [...markdownIn(root, "docs/specs"), template]) {
    if (existsSync(join(root, file)))
      problems.push(...checkSpec(file, read(file)));
  }

  const matches = (known: Known, problem: Problem) =>
    known.file === problem.file && known.rule === problem.rule;
  const stale = baseline
    .filter((known) => !problems.some((problem) => matches(known, problem)))
    .map((known) => ({
      file: known.file,
      rule: "baseline-stale",
      message: `the baseline still lists ${known.rule}, which no longer fires; delete the entry`,
    }));
  return [
    ...problems.filter(
      (problem) => !baseline.some((known) => matches(known, problem)),
    ),
    ...stale,
  ];
}

if (import.meta.main) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const problems = checkDocs(root);
  for (const { file, rule, message } of problems) {
    console.error(`${relative(root, join(root, file))}: ${rule}: ${message}`);
  }
  if (problems.length > 0) {
    console.error(
      `check-docs: ${problems.length} problem${problems.length === 1 ? "" : "s"}`,
    );
    process.exit(1);
  }
}
