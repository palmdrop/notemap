/**
 * A link as Karakeep's `check-url` compares one: parsed, without its fragment,
 * and without a trailing `/` on any path but the root.
 */
export function normalisedUrl(raw: string): string {
  const url = new URL(raw);
  url.hash = "";
  if (url.pathname !== "/" && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.slice(0, -1);
  }
  return url.toString();
}

/**
 * The form of a link this kind sends Karakeep, chosen so `check-url` can always
 * find it again. The lookup scans the stored URLs that **begin with** the
 * normalised form, while a create matches the stored URL exactly and resaves
 * what it matches. A URL that did not begin with its own normalised form — a
 * bare origin, an upper-case or unicode host, `…/x/?q=1` — could be stored,
 * missed by the next lookup and resaved by the next create. So the URL goes as
 * the parser writes it where that begins with its normalised form, and as the
 * normalised form with its fragment otherwise.
 */
export function keepableUrl(raw: string): string {
  const url = new URL(raw);
  const normalised = normalisedUrl(url.href);
  return url.href.startsWith(normalised)
    ? url.href
    : `${normalised}${url.hash}`;
}
