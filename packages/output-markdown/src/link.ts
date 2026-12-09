/** A capture whose first line is one link, and the words after it. */
export type LeadingLink = {
  readonly url: string;
  /** Trimmed; empty where the link was all there was. */
  readonly rest: string;
};

/**
 * Where the first line of `text` is one link and nothing else. A URL sharing
 * its line with prose is prose: splitting there would send half a sentence as
 * the link and keep the other half as words about it. A markdown link's text
 * leads the words, so nothing written is lost.
 */
export function leadingLink(text: string): LeadingLink | undefined {
  const [first = "", ...rest] = lines(text.trim());
  const link = bareLink(first);
  if (link === undefined) return undefined;

  return { url: link.url, rest: joined(link.title, rest.join("\n").trim()) };
}

/** One link line of a capture, and the words under it up to the next. */
export type LinkLine = {
  readonly url: string;
  /** Trimmed; empty where the next line was another link, or nothing. */
  readonly words: string;
};

export type LinkLines = {
  /** The words above the first link, trimmed; the whole text where there is none. */
  readonly lead: string;
  readonly links: readonly LinkLine[];
};

/**
 * Every line of `text` that is one link and nothing else, in order, each with
 * the words under it. A URL inside a sentence stays in the words, on
 * `leadingLink`'s terms.
 */
export function linkLines(text: string): LinkLines {
  const lead: string[] = [];
  const links: { url: string; words: string[] }[] = [];

  for (const line of lines(text)) {
    const link = bareLink(line);
    if (link === undefined) (links.at(-1)?.words ?? lead).push(line);
    else
      links.push({
        url: link.url,
        words: link.title === "" ? [] : [link.title],
      });
  }

  return {
    lead: lead.join("\n").trim(),
    links: links.map((each) => ({
      url: each.url,
      words: each.words.join("\n").trim(),
    })),
  };
}

function lines(text: string): readonly string[] {
  return text.split(/\r?\n/);
}

/** A bare URL, `<url>`, or `[title](url)`, as the whole of a line. */
const MARKDOWN = /^\[([^\]]*)\]\((\S+)\)$/;
const ANGLED = /^<(\S+)>$/;

/**
 * Punctuation a sentence puts after a URL rather than the URL's own, as an
 * autolinking renderer reads it: a closing bracket counts only where the URL
 * did not open one.
 */
const TRAILING = /[.,;:!?'"*_~]+$/;

function bareLink(
  line: string,
): { readonly url: string; readonly title: string } | undefined {
  const candidate = line.trim();

  const markdown = MARKDOWN.exec(candidate);
  if (markdown !== null) {
    const url = web(markdown[2] ?? "");
    return url === undefined
      ? undefined
      : { url, title: (markdown[1] ?? "").trim() };
  }

  const angled = ANGLED.exec(candidate);
  if (angled !== null) {
    const url = web(angled[1] ?? "");
    return url === undefined ? undefined : { url, title: "" };
  }

  if (/\s/.test(candidate)) return undefined;
  const url = web(unpunctuated(candidate));
  return url === undefined ? undefined : { url, title: "" };
}

function unpunctuated(candidate: string): string {
  let url = candidate.replace(TRAILING, "");
  while (url.endsWith(")") && count(url, "(") < count(url, ")")) {
    url = url.slice(0, -1).replace(TRAILING, "");
  }
  return url;
}

function count(text: string, character: string): number {
  return text.split(character).length - 1;
}

/** The URL as written, where it is an http(s) address with a host. */
function web(candidate: string): string | undefined {
  if (!/^https?:\/\//i.test(candidate)) return undefined;
  try {
    new URL(candidate);
  } catch {
    return undefined;
  }
  return candidate;
}

function joined(...parts: readonly string[]): string {
  return parts.filter((part) => part !== "").join("\n\n");
}
