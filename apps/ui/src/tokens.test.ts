import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "vitest";

const src = join(process.cwd(), "src");

/** The one file allowed to name a value, because it is where the roles are defined. */
const DEFINITIONS = join("styles", "tokens.css");

/** The motion's own test, which names curves and durations to check it reads them. */
const MOTION_TEST = join("lib", "motion", "motion.test.ts");

/** Empty, and it stays empty: nothing may be added to it. */
const UNPORTED: readonly string[] = [];

const FORBIDDEN: readonly { what: string; found: RegExp }[] = [
  {
    what: "a hex colour",
    found: /(?<!&)#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/,
  },
  {
    what: "a colour literal",
    found: /\b(?:oklch|oklab|rgba?|hsla?|lch|lab|hwb|color)\(/,
  },
  { what: "a `dark:` variant", found: /\bdark:/ },
  { what: "a font family", found: /font-family\s*:(?![^;]*var\()/ },
  {
    what: "a colour from Tailwind's own palette",
    found:
      /\b(?:text|bg|border|fill|stroke|ring|shadow|accent|caret|decoration|outline|divide|placeholder|from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/,
  },
  {
    what: "a raw value where a role belongs",
    found:
      /\b(?:text|bg|border|fill|stroke|ring|shadow|accent|caret|decoration|outline|divide|placeholder|from|via|to)-\[(?!var\()/,
  },
  {
    what: "a duration, delay or easing of its own",
    found:
      /\b(?:duration|delay)-(?:\d|\[)|\b(?:ease|animate)-(?:in|out|linear|spin|ping|pulse|bounce|\[)|\bduration:\s*(?!0\b)\d|\bdelay:\s*\d|(?:transition|animation)(?:-duration|-delay|-timing-function)?\s*:(?![^;]*var\()[^;{]*(?:\d(?:ms|s)\b|cubic-bezier\(|steps\()/,
  },
  {
    what: "a line height standing as a length",
    found:
      /(?<!(?:line-height:|leading-\[|\/\[|\)[\s_]*\*)[\s_]*)var\(--text-[a-z-]+--line-height\)(?![\s_]*\*[\s_]*var\(--text-)|(?<!var|leading-|\/)\(--text-[a-z-]+--line-height\)/,
  },
  {
    what: "one line of the body text written out, where `--spacing-line` names it",
    found:
      /var\(--text-body\)[\s_]*\*[\s_]*var\(--text-body--line-height\)|var\(--text-body--line-height\)[\s_]*\*[\s_]*var\(--text-body\)/,
  },
  // Roles the shell used to have, each a name for something retired.
  ...[
    "font-mono",
    "font-prose",
    "text-mono",
    "text-prose",
    "text-ink-muted",
    "text-good",
    "text-accent",
    "font-shell",
    "text-shell",
    "bg-ground",
    "text-ground",
    "text-alarm",
    "text-inert",
  ].map((name) => ({
    what: `the retired class \`${name}\``,
    found: new RegExp(`(?<![\\w-])${name}(?![\\w-])`),
  })),
];

function filesUnder(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const here = join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(here) : [here];
  });
}

const shell = [
  ...filesUnder(join(src, "components")),
  ...filesUnder(join(src, "lib")),
  ...filesUnder(join(src, "routes")),
  ...filesUnder(join(src, "styles")),
]
  .map((file) => file.slice(src.length + 1))
  .filter((file) => file !== DEFINITIONS && file !== MOTION_TEST);

const ported = shell.filter((file) => !UNPORTED.includes(file));

test("the shell has files to check at all", () => {
  expect(ported.length).toBeGreaterThan(20);
});

// The global stylesheets sit outside the component tree, so nothing else would
// notice if this gate stopped reaching them.
test("the gate reaches the global styles and lib, and exempts only the roles", () => {
  expect(ported.filter((file) => file.startsWith("styles"))).not.toEqual([]);
  expect(ported).toContain(join("lib", "motion", "motion.ts"));
  expect(ported).not.toContain(DEFINITIONS);
  expect(existsSync(join(src, DEFINITIONS))).toBe(true);
});

test("nothing on the unported list has quietly gone away", () => {
  expect(UNPORTED.filter((file) => !shell.includes(file))).toEqual([]);
});

test.each(FORBIDDEN)("no file in the shell names $what", ({ found }) => {
  const named = ported.filter((file) =>
    found.test(readFileSync(join(src, file), "utf8")),
  );
  expect(named).toEqual([]);
});

/** A line height is a ratio: a length made of one has to multiply it by its size. */
test("the line height gate knows a ratio from a length made of one", () => {
  const gate = FORBIDDEN.find((one) => one.what.startsWith("a line height"));
  const named = (text: string) => gate?.found.test(text);

  expect(named("h-(--text-body--line-height)")).toBe(true);
  expect(named("h-[var(--text-body--line-height)]")).toBe(true);
  expect(named("min-h-[calc(var(--text-body--line-height)*5)]")).toBe(true);
  expect(named("min-h-[calc(5_*_var(--text-body--line-height))]")).toBe(true);
  expect(named("margin-top: var(--text-body--line-height);")).toBe(true);
  expect(named("h-(--text-read-wide--line-height)")).toBe(true);

  expect(named("calc(var(--text-small)*var(--text-small--line-height))")).toBe(
    false,
  );
  expect(
    named("calc(var(--text-small) * var(--text-small--line-height))"),
  ).toBe(false);
  expect(
    named("h-[calc(var(--text-small)_*_var(--text-small--line-height))]"),
  ).toBe(false);
  expect(
    named("calc(var(--text-small--line-height) * var(--text-small))"),
  ).toBe(false);
  expect(named("line-height: var(--text-body--line-height);")).toBe(false);
  expect(named("leading-(--text-small--line-height)")).toBe(false);
  expect(named("leading-[var(--text-small--line-height)]")).toBe(false);
  expect(named("text-small/(--text-body--line-height)")).toBe(false);
});

test("the one line gate finds the body's line however it is multiplied out", () => {
  const gate = FORBIDDEN.find((one) => one.what.startsWith("one line"));
  const named = (text: string) => gate?.found.test(text);

  expect(named("calc(var(--text-body)*var(--text-body--line-height))")).toBe(
    true,
  );
  expect(
    named("h-[calc(var(--text-body)_*_var(--text-body--line-height)+1rem)]"),
  ).toBe(true);
  expect(named("calc(var(--text-body--line-height) * var(--text-body))")).toBe(
    true,
  );
  expect(
    named("calc(var(--text-small) * var(--text-small--line-height))"),
  ).toBe(false);
});

/**
 * A Svelte `transition:` directive is not a CSS declaration, and a digit
 * somewhere after one is not a duration of its own.
 */
test("the duration gate knows a declaration from a directive", () => {
  const gate = FORBIDDEN.find((one) => one.what.startsWith("a duration"));
  const named = (text: string) => gate?.found.test(text);

  expect(named("transition: opacity 150ms ease")).toBe(true);
  expect(named("animation-duration: 0.2s")).toBe(true);
  expect(named("transition-timing-function: cubic-bezier(0, 0, 1, 1)")).toBe(
    true,
  );
  expect(named("transition: opacity var(--duration-short)")).toBe(false);
  expect(named("{ duration: 200, easing }")).toBe(true);
  expect(named("{ duration: 0, easing }")).toBe(false);
  expect(named('transition:fade\n></div>\n<div class="row-start-2 h-9">')).toBe(
    false,
  );
});

/**
 * A face is preloaded by the page and declared by the stylesheet; a preload of a
 * file the stylesheet no longer names is a download for nothing, and the face
 * then swaps in late.
 */
test("every face the page preloads is one the stylesheet declares, and is served", () => {
  const page = readFileSync(join(src, "app.html"), "utf8");
  const sheet = readFileSync(join(src, "styles", "tokens.css"), "utf8");

  const preloaded = [...page.matchAll(/<link\b[^>]*>/gs)]
    .map(([tag]) => tag)
    .filter((tag) => /\brel="preload"/.test(tag) && /\bas="font"/.test(tag))
    .map((tag) => /\bhref="([^"]+)"/.exec(tag)?.[1]);
  const declared = [...sheet.matchAll(/@font-face[^}]*url\("([^"]+)"\)/gs)].map(
    (match) => match[1],
  );

  expect(preloaded.length).toBeGreaterThan(0);
  expect(declared).toEqual(expect.arrayContaining(preloaded));
  for (const url of declared) {
    expect(existsSync(join(process.cwd(), "static", url ?? "")), url).toBe(
      true,
    );
  }
});
