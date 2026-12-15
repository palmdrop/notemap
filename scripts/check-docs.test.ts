import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";

import {
  anchorsOf,
  checkAdrIndex,
  checkAdrNumbers,
  checkDocs,
  checkLinks,
  checkMap,
  checkPlacement,
  checkPlan,
  checkReview,
  checkSpec,
} from "./check-docs.ts";

const rules = (problems: readonly { rule: string }[]) =>
  problems.map((problem) => problem.rule);

const review = (status: string, findings: number, resolution?: string) =>
  [
    "# Review",
    `**Status**: ${status}`,
    ...Array.from({ length: findings }, (_, i) => `### ${i + 1}. Finding`),
    ...(resolution === undefined ? [] : ["## Resolution", resolution]),
  ].join("\n");

describe("checkReview", () => {
  const OPEN_BUT_DONE = ["review-open-but-fully-resolved"];

  it("flags Resolved with no Resolution", () => {
    assert.deepEqual(rules(checkReview("r.md", review("Resolved", 2))), [
      "review-resolved-without-resolution",
    ]);
  });

  it("skips a review with no numbered findings", () => {
    assert.deepEqual(rules(checkReview("r.md", review("Resolved", 0))), []);
    assert.deepEqual(rules(checkReview("r.md", review("Open", 0, "ok"))), []);
  });

  it("does not count a heading inside a fence or a comment as a finding", () => {
    const text = [
      "# Review",
      "**Status**: Resolved",
      "```",
      "### 1. Example",
      "```",
      "<!--",
      "### 2. Example",
      "-->",
    ].join("\n");
    assert.deepEqual(rules(checkReview("r.md", text)), []);
  });

  it("keeps checking a review that has findings", () => {
    assert.deepEqual(rules(checkReview("r.md", review("Resolved", 1))), [
      "review-resolved-without-resolution",
    ]);
  });

  it("flags Resolved whose Resolution is only the template comment", () => {
    const text = review("Resolved", 1, "<!--\n1. **Fixed.** x\n-->");
    assert.deepEqual(rules(checkReview("r.md", text)), [
      "review-resolved-without-resolution",
    ]);
  });

  it("reads every Resolution heading", () => {
    const text = `${review("Open", 2, "")}\n## Resolution\n1. Fixed.\n2. Fixed.`;
    assert.deepEqual(rules(checkReview("r.md", text)), OPEN_BUT_DONE);
  });

  const covering: Record<string, string> = {
    "numbered entries": "1. **Fixed.**\n2. **Fixed.**\n3. **Fixed.**",
    "bold entries": "**1.** a\n**2.** b\n**3.** c",
    "grouped entries": "**1, 2.** a\n**3.** b",
    "ranged entries, en dash": "**1–3.** all",
    "ranged entries, hyphen": "**1-3.** all",
    "prose entries": "(1) a. (2) b. (3) c.",
    "prose ranges": "(1) a. (2)–(3) fixed as suggested.",
    "a list with and": "1 and 2. a\n**3.** b",
  };
  for (const [name, resolution] of Object.entries(covering)) {
    it(`flags Open whose Resolution covers all findings by ${name}`, () => {
      assert.deepEqual(
        rules(checkReview("r.md", review("Open", 3, resolution))),
        OPEN_BUT_DONE,
      );
    });
  }

  it("leaves Open alone while a finding is unanswered", () => {
    assert.deepEqual(
      rules(checkReview("r.md", review("Open", 3, "**1, 2.** a"))),
      [],
    );
    assert.deepEqual(
      rules(checkReview("r.md", review("Open", 4, "**1–3.** a"))),
      [],
    );
  });

  it("does not take a date for finding numbers", () => {
    assert.deepEqual(
      rules(checkReview("r.md", review("Open", 1, "**2026-09-01.**"))),
      [],
    );
  });

  it("leaves Resolved alone where every entry answers", () => {
    assert.deepEqual(
      rules(
        checkReview(
          "r.md",
          review(
            "Resolved",
            3,
            "1. **Fixed.** a\n2. **Won't fix.** b\n3. **Mitigated.** c",
          ),
        ),
      ),
      [],
    );
  });

  for (const label of ["Still open", "Unverified"]) {
    it(`flags Resolved where an entry is ${label}`, () => {
      assert.deepEqual(
        rules(
          checkReview(
            "r.md",
            review("Resolved", 2, `1. **Fixed.** a\n2. **${label}.** b`),
          ),
        ),
        ["review-resolved-with-unsettled-entries"],
      );
    });

    it(`leaves Partially addressed alone where an entry is ${label}`, () => {
      assert.deepEqual(
        rules(
          checkReview(
            "r.md",
            review(
              "Partially addressed",
              2,
              `1. **Fixed.** a\n2. **${label}.** b`,
            ),
          ),
        ),
        [],
      );
    });

    it(`leaves Open alone where an entry is ${label}`, () => {
      assert.deepEqual(
        rules(
          checkReview(
            "r.md",
            review("Open", 2, `1. **Fixed.** a\n2. **${label}.** b`),
          ),
        ),
        [],
      );
    });
  }

  it("flags Partially addressed with no Resolution", () => {
    assert.deepEqual(
      rules(checkReview("r.md", review("Partially addressed", 2))),
      ["review-partial-without-resolution"],
    );
  });

  it("flags Partially addressed where every finding is answered", () => {
    assert.deepEqual(
      rules(
        checkReview(
          "r.md",
          review("Partially addressed", 2, "1. **Fixed.** a\n2. **Fixed.** b"),
        ),
      ),
      ["review-partial-fully-answered"],
    );
  });

  it("leaves Partially addressed alone where a finding has no entry", () => {
    assert.deepEqual(
      rules(
        checkReview(
          "r.md",
          review("Partially addressed", 3, "1. **Fixed.** a"),
        ),
      ),
      [],
    );
  });
});

describe("checkPlan", () => {
  it("flags Done with an open task", () => {
    assert.deepEqual(
      rules(checkPlan("p.md", "**Status**: Done\n- [x] a\n- [ ] b")),
      ["plan-done-with-open-tasks"],
    );
  });

  it("ignores open tasks in fences and in plans not Done", () => {
    assert.deepEqual(
      rules(checkPlan("p.md", "**Status**: Done\n```\n- [ ] b\n```")),
      [],
    );
    assert.deepEqual(
      rules(checkPlan("p.md", "**Status**: In progress\n- [ ] b")),
      [],
    );
  });
});

describe("checkSpec", () => {
  for (const heading of ["**Shipped**:", "**Shipped:**", "Shipped:"]) {
    it(`flags a Shipped list headed ${heading}`, () => {
      assert.deepEqual(
        rules(checkSpec("s.md", `# Spec\n\n${heading}\n\n- a`)),
        ["spec-shipped-list"],
      );
    });
  }

  it("ignores one in a fence, and the word in a sentence", () => {
    assert.deepEqual(
      rules(
        checkSpec("s.md", "```\n**Shipped**:\n```\nWhat shipped is history."),
      ),
      [],
    );
  });
  it("flags a date in the prose, however it is set", () => {
    for (const aside of [
      "*Added 2026-09-29*: it does.",
      "It does *(2026-11-25)*.",
      "Since 2026-09-24 it does.",
    ]) {
      assert.deepEqual(rules(checkSpec("s.md", `# Spec\n\n${aside}\n`)), [
        "spec-dated-aside",
      ]);
    }
  });

  it("leaves dates in code, the header, Prior decisions and Open questions", () => {
    const text = [
      "# Spec",
      "**Last updated**: 2026-12-14",
      "It answers `2026-01-01T00:00:00Z`.",
      "```\n2026-01-01\n```",
      "## Prior decisions",
      "- 2026-08-02 — decided.",
      "## Open questions",
      "- [ ] 2026-08-12 — whether.",
      "## Acceptance criteria",
      "- It holds.",
    ].join("\n");
    assert.deepEqual(checkSpec("s.md", text), []);
  });

  it("flags a date in a section after Open questions", () => {
    const text =
      "# Spec\n## Open questions\n- a\n## Acceptance criteria\n- 2026-08-12 it held.\n";
    assert.deepEqual(rules(checkSpec("s.md", text)), ["spec-dated-aside"]);
  });
});

describe("anchorsOf", () => {
  it("writes each heading's anchor as GitHub does", () => {
    const text = [
      "# Spec: HTTP API (`/v1`)",
      "### The ports — the seam for offline",
      "### Why `hono/csrf` was not the answer",
      "## [Linked](x.md) *and* _marked_ snake_case",
      "## Twice",
      "## Twice",
      "```\n## Not a heading\n```",
      '<a id="by-hand"></a>',
    ].join("\n");
    assert.deepEqual(
      [...anchorsOf(text)],
      [
        "spec-http-api-v1",
        "the-ports--the-seam-for-offline",
        "why-honocsrf-was-not-the-answer",
        "linked-and-marked-snake_case",
        "twice",
        "twice-1",
        "by-hand",
      ],
    );
  });
});

describe("checkAdrNumbers", () => {
  it("flags files sharing a number", () => {
    const found = checkAdrNumbers([
      "docs/adr/0001-a.md",
      "docs/adr/0001-b.md",
      "docs/adr/0002-c.md",
    ]);
    assert.deepEqual(
      found.map((problem) => problem.file),
      ["docs/adr/0001-a.md", "docs/adr/0001-b.md"],
    );
  });
});

describe("checkLinks", () => {
  const only = new Set([join("/r", "docs/plans/p.md")]);
  const exists = (path: string) => only.has(path);

  it("flags a relative link and a backticked path to a missing file", () => {
    const text =
      "[a](../plans/p.md) [b](../plans/no.md#h) `docs/plans/gone.md` `docs/plans/p.md`";
    assert.equal(checkLinks("docs/specs/s.md", text, exists, "/r").length, 2);
  });

  it("checks each file a brace list names", () => {
    const text = "`docs/plans/{p,gone}.md`";
    assert.deepEqual(
      checkLinks("docs/specs/s.md", text, exists, "/r").map((p) => p.message),
      ["names docs/plans/gone.md, which does not exist"],
    );
  });

  it("flags an anchor no heading offers, here or in another file", () => {
    const anchors = (path: string) =>
      path === join("/r", "docs/plans/p.md")
        ? new Set(["kept"])
        : new Set(["here"]);
    const text =
      "[a](../plans/p.md#kept) [b](../plans/p.md#gone) [c](#here) [d](#nowhere)";
    assert.deepEqual(
      checkLinks("docs/specs/s.md", text, exists, "/r", anchors).map(
        (p) => p.message,
      ),
      [
        "links to ../plans/p.md#gone, a heading that does not exist",
        "links to #nowhere, a heading that does not exist",
      ],
    );
  });

  it("leaves urls, anchors and placeholders alone", () => {
    const text = "[a](https://x.y/z.md) [b](#h) `docs/plans/<name>.md`";
    assert.deepEqual(checkLinks("docs/specs/s.md", text, exists, "/r"), []);
  });
});

describe("checkPlacement", () => {
  const plan = (status: string) => `# Plan\n\n**Status**: ${status}\n`;

  it("flags a closed plan or review outside done/", () => {
    assert.deepEqual(
      rules([
        ...checkPlacement("docs/plans/p.md", "plans", plan("Done")),
        ...checkPlacement("docs/plans/p.md", "plans", plan("Invalid")),
        ...checkPlacement(
          "docs/reviews/r.md",
          "reviews",
          review("Resolved", 1),
        ),
      ]),
      ["closed-outside-done", "closed-outside-done", "closed-outside-done"],
    );
  });

  it("flags an open plan or review in done/", () => {
    assert.deepEqual(
      rules([
        ...checkPlacement("docs/plans/done/p.md", "plans", plan("In progress")),
        ...checkPlacement(
          "docs/reviews/done/r.md",
          "reviews",
          review("Partially addressed", 1),
        ),
      ]),
      ["open-in-done", "open-in-done"],
    );
  });

  it("leaves each where it belongs", () => {
    assert.deepEqual(
      [
        ...checkPlacement("docs/plans/p.md", "plans", plan("Todo")),
        ...checkPlacement("docs/plans/done/p.md", "plans", plan("Done ")),
        ...checkPlacement("docs/reviews/r.md", "reviews", review("Open", 1)),
        ...checkPlacement(
          "docs/reviews/done/r.md",
          "reviews",
          review("Closed — 2026-08-06", 1),
        ),
      ],
      [],
    );
  });
});

describe("checkMap", () => {
  const agents = (rows: string) =>
    `# A\n\n## Map\n\n| Package | Owns | Start at |\n| --- | --- | --- |\n${rows}\n## Next\n`;
  const exists = (path: string) => path === "packages/a/src/index.ts";

  it("flags a package with no row", () => {
    assert.deepEqual(
      checkMap(
        agents("| `packages/a` | a | `index.ts` |"),
        ["packages/a", "apps/b"],
        exists,
      ).map((p) => p.message),
      ["apps/b has no row in the map"],
    );
  });

  it("flags a row whose package or file is gone", () => {
    assert.deepEqual(
      checkMap(
        agents(
          "| `packages/a` | a | `main.ts` |\n| `apps/gone` | g | `index.ts` |",
        ),
        ["packages/a"],
        exists,
      ).map((p) => p.message),
      ["packages/a/src/main.ts does not exist", "apps/gone is not a package"],
    );
  });

  it("leaves a matching map alone, and flags a missing one", () => {
    assert.deepEqual(
      checkMap(
        agents("| `packages/a` | a | `index.ts` |"),
        ["packages/a"],
        exists,
      ),
      [],
    );
    assert.deepEqual(rules(checkMap("# A\n", ["packages/a"], exists)), [
      "map-missing",
    ]);
  });
});

describe("checkAdrIndex", () => {
  const files = [
    "docs/adr/0000-template.md",
    "docs/adr/0001-a.md",
    "docs/adr/0002-b.md",
  ];

  it("flags an ADR with no row, and not the template", () => {
    assert.deepEqual(
      checkAdrIndex(files, "| 1 | [A](0001-a.md) | Accepted | |").map(
        (p) => p.message,
      ),
      ["0002-b.md has no row"],
    );
  });

  it("flags a missing index", () => {
    assert.deepEqual(rules(checkAdrIndex(files, undefined)), [
      "adr-index-missing",
    ]);
  });
});

describe("checkDocs", () => {
  const tree = (files: Record<string, string>) => {
    const root = mkdtempSync(join(tmpdir(), "check-docs-"));
    for (const [name, text] of Object.entries({
      "docs/adr/0001-a.md": "",
      "docs/adr/README.md": "[A](0001-a.md)",
      "CONTEXT.md": "",
      ...files,
    })) {
      mkdirSync(dirname(join(root, name)), { recursive: true });
      writeFileSync(join(root, name), text);
    }
    return root;
  };

  it("hides a baselined problem and fails on a stale entry", () => {
    const root = tree({ "docs/reviews/done/c.md": review("Resolved", 1) });
    const known = {
      file: "docs/reviews/done/c.md",
      rule: "review-resolved-without-resolution",
    };
    assert.deepEqual(checkDocs(root, [known]), []);

    const fixed = tree({
      "docs/reviews/done/c.md": review("Resolved", 1, "1. ok"),
    });
    assert.deepEqual(rules(checkDocs(fixed, [known])), ["baseline-stale"]);
  });

  it("checks every spec, at any depth, and the template, for a Shipped list", () => {
    const root = tree({
      "docs/specs/s.md": "# Spec\n\n**Shipped**:\n",
      "docs/specs/shell/t.md": "# Spec\n\n**Shipped**:\n",
      "docs/specs/_template.md": "# Spec\n\n**Shipped**:\n",
    });
    assert.deepEqual(
      checkDocs(root, []).map((problem) => problem.file),
      ["docs/specs/s.md", "docs/specs/shell/t.md", "docs/specs/_template.md"],
    );
  });

  it("checks the links in every doc, at any depth", () => {
    const root = tree({
      "docs/plans/done/p.md": "[x](../gone.md)",
      "docs/reviews/r.md": "`docs/plans/gone.md`",
      "docs/adr/0002-b.md": "[x](gone.md)",
      "docs/adr/README.md": "[A](0001-a.md) [B](0002-b.md)",
      "AGENTS.md": "[x](docs/gone.md)",
    });
    assert.deepEqual(
      checkDocs(root, [])
        .filter((problem) => problem.rule === "broken-link")
        .map((problem) => problem.file),
      [
        "docs/adr/0002-b.md",
        "docs/plans/done/p.md",
        "docs/reviews/r.md",
        "AGENTS.md",
      ],
    );
  });

  it("checks where every plan and review is filed", () => {
    const root = tree({
      "docs/plans/done/p.md": "**Status**: Todo\n",
      "docs/reviews/r.md": "**Status**: Resolved\n",
    });
    assert.deepEqual(
      checkDocs(root, []).map((problem) => [problem.file, problem.rule]),
      [
        ["docs/reviews/r.md", "closed-outside-done"],
        ["docs/plans/done/p.md", "open-in-done"],
      ],
    );
  });

  it("skips the template", () => {
    const root = tree({ "docs/reviews/_template.md": review("Resolved", 1) });
    assert.deepEqual(checkDocs(root, []), []);
  });
});
