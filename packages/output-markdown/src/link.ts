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
  const candidate = first.trim();
  if (/\s/.test(candidate)) return undefined;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return undefined;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;

  return { url: candidate, rest: trimmed.slice(first.length).trim() };
}
