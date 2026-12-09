/** A capture whose first line is one link, and the words after it. */
export type LeadingLink = {
  readonly url: string;
  /** Trimmed; empty where the link was all there was. */
  readonly rest: string;
};

/**
 * Where the first line of `text` is one http(s) URL and nothing else. A URL
 * sharing its line with prose is prose: splitting there would send half a
 * sentence as the link and keep the other half as words about it.
 */
export function leadingLink(text: string): LeadingLink | undefined {
  const trimmed = text.trim();
  const [first = ""] = trimmed.split("\n");
  const url = bareUrl(first);
  if (url === undefined) return undefined;

  return { url, rest: trimmed.slice(first.length).trim() };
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
 * Every line of `text` that is one http(s) URL and nothing else, in order,
 * each with the words under it. A URL inside a sentence stays in the words, on
 * `leadingLink`'s terms.
 */
export function linkLines(text: string): LinkLines {
  const lead: string[] = [];
  const links: { url: string; words: string[] }[] = [];

  for (const line of text.split("\n")) {
    const url = bareUrl(line);
    if (url !== undefined) links.push({ url, words: [] });
    else (links.at(-1)?.words ?? lead).push(line);
  }

  return {
    lead: lead.join("\n").trim(),
    links: links.map((each) => ({
      url: each.url,
      words: each.words.join("\n").trim(),
    })),
  };
}

function bareUrl(line: string): string | undefined {
  const candidate = line.trim();
  if (/\s/.test(candidate)) return undefined;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return undefined;
  }

  return url.protocol === "http:" || url.protocol === "https:"
    ? candidate
    : undefined;
}
