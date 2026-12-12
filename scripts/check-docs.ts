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
  {
    file: "docs/reviews/capture-draft-2026-09-22.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/collapsed-routing-records-2026-10-22.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/feed-jump-and-field-hints-2026-11-12.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/held-row-and-a-fresh-queue-2026-09-08.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/job-subject-union-2026-08-14.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/shell-minor-changes-2026-09-15.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/karakeep-destination-2026-12-09.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/loading-and-motion-2026-09-25.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/mobile-design-review-2026-11-09.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/mobile-design-review-2026-11-13.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/mobile-rethink-audit-2026-10-30.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/offline-attachment-2026-08-26.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/reviews/raycast-capture-form-2026-10-20.md",
    rule: "review-resolved-without-resolution",
  },
  {
    file: "docs/plans/a-pool-holds-settings.md",
    rule: "plan-done-with-open-tasks",
  },
  {
    file: "docs/plans/asset-upload-and-images.md",
    rule: "plan-done-with-open-tasks",
  },
  {
    file: "docs/plans/destinations-in-the-pool.md",
    rule: "plan-done-with-open-tasks",
  },
  {
    file: "docs/plans/features-from-the-mobile-rethink.md",
    rule: "plan-done-with-open-tasks",
  },
  {
    file: "docs/plans/mobile-first-rethink.md",
    rule: "plan-done-with-open-tasks",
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

function resolvedNumbers(resolution: string): Set<string> {
  const numbers = new Set<string>();
  const entry = new RegExp(
    String.raw`^[ \t]*(?:[-*][ \t]+)?(?:\*\*)?(${LIST})(?:\.|:|\*\*)`,
    "gm",
  );
  for (const match of resolution.matchAll(entry)) expand(match[1]!, numbers);

  const prosy = /\((\d+[a-z]?)\)(?:\s*[–-]\s*\((\d+[a-z]?)\))?/g;
  for (const match of resolution.matchAll(prosy)) {
    expand(match[2] ? `${match[1]}–${match[2]}` : match[1]!, numbers);
  }
  return numbers;
}

export function checkReview(file: string, text: string): Problem[] {
  const status = statusOf(text);
  if (status === undefined) return [];
  const resolution = resolutionOf(text);
  const problems: Problem[] = [];

  if (RESOLVED.test(status) && resolution === undefined) {
    problems.push({
      file,
      rule: "review-resolved-without-resolution",
      message:
        "Status says the findings are taken, and there is no `## Resolution` section, or it holds only a comment",
    });
  }

  if (/^open\b/i.test(status) && resolution !== undefined) {
    const findings = findingNumbers(text);
    const answered = resolvedNumbers(resolution);
    if (
      findings.size > 0 &&
      [...findings].every((number) => answered.has(number))
    ) {
      problems.push({
        file,
        rule: "review-open-but-fully-resolved",
        message:
          "the Resolution answers every finding, and Status still says Open",
      });
    }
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

export function checkLinks(
  file: string,
  text: string,
  exists: (path: string) => boolean,
  root: string,
): Problem[] {
  const problems: Problem[] = [];
  const body = prose(text);
  for (const match of body.matchAll(
    /`(docs\/(?:plans|adr|reviews|specs)\/[^`<>*\s]+?\.md)`/g,
  )) {
    if (!exists(resolve(root, match[1]!))) {
      problems.push({
        file,
        rule: "spec-broken-link",
        message: `names ${match[1]}, which does not exist`,
      });
    }
  }
  for (const match of body.matchAll(
    /\]\((?!https?:|mailto:|#)([^)\s]+?\.md)(?:#[^)\s]*)?\)/g,
  )) {
    const target = resolve(root, dirname(file), decodeURIComponent(match[1]!));
    if (!exists(target)) {
      problems.push({
        file,
        rule: "spec-broken-link",
        message: `links to ${match[1]}, which does not exist`,
      });
    }
  }
  return problems;
}

function markdownIn(root: string, folder: string): string[] {
  const dir = join(root, folder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md") && !name.startsWith("_"))
    .sort()
    .map((name) => `${folder}/${name}`);
}

export function checkDocs(
  root: string,
  baseline: readonly Known[] = BASELINE,
): Problem[] {
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const problems: Problem[] = [];

  for (const file of markdownIn(root, "docs/reviews")) {
    problems.push(...checkReview(file, read(file)));
  }
  for (const file of markdownIn(root, "docs/plans")) {
    problems.push(...checkPlan(file, read(file)));
  }
  problems.push(
    ...checkAdrNumbers(
      readdirSync(join(root, "docs/adr"))
        .filter((name) => name.endsWith(".md"))
        .map((name) => `docs/adr/${name}`),
    ),
  );
  const specs = [...markdownIn(root, "docs/specs"), "CONTEXT.md"];
  for (const file of specs) {
    problems.push(...checkLinks(file, read(file), existsSync, root));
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
