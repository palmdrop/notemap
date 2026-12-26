import { fromMarkdown } from "mdast-util-from-markdown";
import type { Heading, List, Root, RootContent } from "mdast";

/** The level a heading this package has to write itself gets. */
const OWN_LEVEL = "##";

/** The note as it is to be written, and the fragment as it went into it. */
export type Inserted = { readonly file: string; readonly inserted: string };

/** Whether a fragment opens what it is filed into or closes it. */
export type FirstOrLast = "first" | "last";

/**
 * A heading that is not there is written rather than refused: sections of a
 * daily note appear as things are filed into them.
 *
 * The note is parsed but never re-rendered. What comes back is one offset, and
 * the fragment is spliced into the original string at it — writing the tree
 * back would reformat somebody's note around an insertion they asked for at the
 * end of it.
 */
export function insertUnder(
  existing: string,
  fragment: string,
  heading?: string,
  at: FirstOrLast = "last",
): Inserted {
  const { frontmatter, body } = splitFrontmatter(existing);
  if (frontmatter === "") return placedIn(body, fragment, heading, at);

  const gap = /^\n*/.exec(body)?.[0] ?? "";
  const rest = body.slice(gap.length);
  const placed = placedIn(rest, fragment, heading, at);
  return {
    file: `${frontmatter}${rest.trim() === "" ? "\n" : gap}${placed.file}`,
    inserted: placed.inserted,
  };
}

function placedIn(
  existing: string,
  fragment: string,
  heading: string | undefined,
  at: FirstOrLast,
): Inserted {
  if (existing.trim() === "") {
    const added = trimmed(fragment);
    return {
      file: join(heading === undefined ? [added] : [head(heading), added]),
      inserted: fragment,
    };
  }

  const tree = fromMarkdown(existing);
  const opened =
    heading === undefined
      ? undefined
      : tree.children.findIndex(
          (node) =>
            isHeading(node) &&
            headingKey(headingText(existing, node)) === headingKey(heading),
        );
  if (heading !== undefined && opened === -1) {
    return {
      file: join([trimmed(existing), head(heading), trimmed(fragment)]),
      inserted: fragment,
    };
  }

  return at === "first"
    ? first(existing, tree, fragment, opened)
    : last(existing, tree, fragment, opened);
}

function last(
  existing: string,
  tree: Root,
  fragment: string,
  opened: number | undefined,
): Inserted {
  const ends =
    opened === undefined ? tree.children.length : endOfSection(tree, opened);
  const { inserted, gap } = joining(
    existing,
    tree.children[ends - 1],
    fragment,
  );
  const added = trimmed(inserted);

  const offset = tree.children[ends]?.position?.start.offset;
  const file =
    offset === undefined
      ? `${trimmed(existing)}${gap}${added}\n`
      : `${trimmed(existing.slice(0, offset))}${gap}${join([
          added,
          trimmed(existing.slice(offset)),
        ])}`;

  return { file, inserted };
}

/**
 * Straight under the heading, or at the top of the note, unless the fragment is
 * a list and the section has one of its sort before any subheading: then it
 * opens that list, below whatever prose introduces it. With no heading only a
 * list the note opens with is joined, since the top of the note is asked for.
 */
function first(
  existing: string,
  tree: Root,
  fragment: string,
  opened: number | undefined,
): Inserted {
  const from = opened === undefined ? 0 : opened + 1;
  const parsed = fromMarkdown(fragment).children;
  const opens = parsed.length === 1 ? parsed[0] : undefined;

  const ends =
    opened === undefined
      ? Math.min(1, tree.children.length)
      : endOfSection(tree, opened);
  const joined = isList(opens)
    ? firstListLike(tree, from, ends, opens)
    : undefined;
  const target = joined ?? from;

  const joins =
    joined === undefined
      ? { inserted: fragment, gap: "\n\n" }
      : joining(existing, tree.children[joined], fragment);

  const start = tree.children[target]?.position?.start.offset;
  if (start === undefined) {
    const added = trimmed(joins.inserted);
    return {
      file: `${trimmed(existing)}\n\n${added}\n`,
      inserted: joins.inserted,
    };
  }

  // An indented list's next line at the margin would hold the list as its own child.
  const line = existing.lastIndexOf("\n", start - 1) + 1;
  const inserted = indented(joins.inserted, existing.slice(line, start));
  const before = trimmed(existing.slice(0, line));
  return {
    file: `${before === "" ? "" : `${before}\n\n`}${trimmed(inserted)}${joins.gap}${existing.slice(line)}`,
    inserted,
  };
}

function indented(text: string, indent: string): string {
  return text.replace(/^(?=.)/gm, indent);
}

/** The first list of `like`'s sort in `[from, ends)`, stopping at a subheading. */
function firstListLike(
  tree: Root,
  from: number,
  ends: number,
  like: List,
): number | undefined {
  for (let index = from; index < ends; index += 1) {
    const node = tree.children[index];
    if (node === undefined || isHeading(node)) return undefined;
    if (isList(node) && node.ordered === like.ordered) return index;
  }
  return undefined;
}

const FRONTMATTER = /^---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?---[ \t]*(?:\r?\n|$)/;

/**
 * A note's frontmatter, through its closing fence, and what follows it. Parsed
 * as markdown, the fences are a thematic break and a setext underline, which
 * would make the last line of the YAML a heading.
 */
export function splitFrontmatter(note: string): {
  frontmatter: string;
  body: string;
} {
  const frontmatter = FRONTMATTER.exec(note)?.[0] ?? "";
  return { frontmatter, body: note.slice(frontmatter.length) };
}

/**
 * A fragment opening with a list, landing straight after a list of the same
 * sort, joins it: one newline rather than the blank line that would loosen a
 * tight list, and a bullet list's own marker, without which the fragment
 * would start a list of its own.
 */
function joining(
  existing: string,
  last: RootContent | undefined,
  fragment: string,
): { inserted: string; gap: string } {
  const opens = fromMarkdown(fragment).children[0];
  if (!isList(opens) || !isList(last) || opens.ordered !== last.ordered) {
    return { inserted: fragment, gap: "\n\n" };
  }

  const marker = last.ordered === true ? undefined : bulletAt(existing, last);
  return {
    inserted:
      marker === undefined ? fragment : rebulleted(fragment, opens, marker),
    gap: last.spread === true ? "\n\n" : "\n",
  };
}

const BULLET = /^[ \t]*([-*+])/;

function bulletAt(source: string, list: List): string | undefined {
  const offset = list.position?.start.offset;
  return offset === undefined
    ? undefined
    : BULLET.exec(source.slice(offset))?.[1];
}

/** Each of the list's own items written with `marker`, leaving nested lists as they are. */
function rebulleted(fragment: string, list: List, marker: string): string {
  let written = fragment;
  for (const item of list.children) {
    const offset = item.position?.start.offset;
    const found =
      offset === undefined ? null : BULLET.exec(written.slice(offset));
    if (offset === undefined || found === null) continue;

    const at = offset + found[0].length - 1;
    written = `${written.slice(0, at)}${marker}${written.slice(at + 1)}`;
  }
  return written;
}

/**
 * Where the section opened at `at` stops, as the index of the first block that
 * is not in it — the next heading no deeper than its own, or the end of the
 * note.
 *
 * A `#` inside a fenced code block is not one of those, which is the whole
 * reason this reads a parse rather than the lines: `# install deps` in a shell
 * block used to end the section, and the fragment landed inside the fence.
 */
function endOfSection(tree: Root, at: number): number {
  const opened = tree.children[at];
  if (opened === undefined || !isHeading(opened)) return tree.children.length;

  const next = tree.children.findIndex(
    (node, index) =>
      index > at && isHeading(node) && node.depth <= opened.depth,
  );
  return next < 0 ? tree.children.length : next;
}

function isList(node: RootContent | undefined): node is List {
  return node?.type === "list";
}

export function isHeading(node: RootContent): node is Heading {
  return node.type === "heading";
}

/**
 * The heading's own text, taken from the source rather than from its children,
 * so `## Read: *Borges*` matches what a person typed into the form instead of
 * what its emphasis parsed to.
 */
export function headingText(source: string, heading: Heading): string {
  const start = heading.position?.start.offset;
  const end = heading.position?.end.offset;
  if (start === undefined || end === undefined) return "";

  return (
    source
      .slice(start, end)
      // The underline of a setext heading, which is part of the heading and not
      // part of what it says.
      .replace(/\n[=-]+[ \t]*$/, "")
      // `\s*`, not `\s+`: a heading that is nothing but its hashes says
      // nothing, and a browse offers what a note says.
      .replace(/^#{1,6}\s*/, "")
      .replace(/\s+#*\s*$/, "")
      .trim()
  );
}

/**
 * What two headings are compared by. Without case: `next` typed for a note's
 * `## Next` writing a second heading beside it is never what was meant.
 */
export function headingKey(text: string): string {
  return text.toLowerCase();
}

function head(heading: string): string {
  return `${OWN_LEVEL} ${heading}`;
}

/** No trailing blank lines: one blank line between blocks is this file's join. */
function trimmed(text: string): string {
  return text.replace(/\n+$/, "");
}

function join(blocks: readonly string[]): string {
  return `${blocks.filter((block) => block !== "").join("\n\n")}\n`;
}
