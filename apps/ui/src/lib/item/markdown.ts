import { micromark } from "micromark";
import {
  gfmAutolinkLiteral,
  gfmAutolinkLiteralHtml,
} from "micromark-extension-gfm-autolink-literal";

import { followable } from "./link";

/** Enough for every row a long walk of the feed draws. */
const KEPT = 2000;

/** `answer` for each of the last `KEPT` texts asked about, the oldest let go of first. */
function remembered<T>(answer: (text: string) => T): (text: string) => T {
  const held = new Map<string, T>();
  return (text) => {
    if (held.has(text)) return held.get(text) as T;
    const made = answer(text);
    held.set(text, made);
    const oldest = held.keys().next();
    if (held.size > KEPT && oldest.done !== true) held.delete(oldest.value);
    return made;
  };
}

/**
 * What a person wrote, as CommonMark, ready to be put into the page. Raw HTML in
 * the source is escaped rather than passed through, and a link is kept only
 * where its address is one this shell would follow anyway: a `javascript:`
 * address in an `href` is script on this origin, and the words came from a
 * capture, a destination or a template — never from the shell. An image is
 * never drawn: its address would be fetched by whoever opens the row, so it is
 * a link to that address instead.
 */
export const rendered = remembered(render);

function render(text: string): string {
  const holder = document.createElement("template");
  holder.innerHTML = micromark(text, {
    extensions: [gfmAutolinkLiteral()],
    htmlExtensions: [gfmAutolinkLiteralHtml()],
  });

  const wrapping = new Set<Element>();
  for (const image of holder.content.querySelectorAll("img")) {
    const address = image.getAttribute("src") ?? "";
    const alt = image.getAttribute("alt") ?? "";
    const outer = image.closest("a");

    if (outer !== null) {
      wrapping.add(outer);
      if (alt === "") image.remove();
      else image.replaceWith(alt);
      continue;
    }

    const words = alt || address;
    if (words === "") {
      image.remove();
      continue;
    }

    const link = document.createElement("a");
    link.setAttribute("href", address);
    link.setAttribute("data-image", "");
    link.textContent = words;
    image.replaceWith(link);
  }

  for (const link of wrapping) {
    if ((link.textContent ?? "").trim() !== "") continue;
    const address = link.getAttribute("href") ?? "";
    if (address === "") link.remove();
    else link.textContent = address;
  }

  for (const link of holder.content.querySelectorAll("a[href]")) {
    const href = followable(link.getAttribute("href") ?? undefined);
    if (href === undefined) {
      link.removeAttribute("href");
    } else {
      link.setAttribute("rel", "noreferrer");
      link.setAttribute("target", "_blank");
    }
  }

  // A task list item, `- [ ] call back`: drawn as the box it stands for rather
  // than as the brackets it was typed with.
  for (const item of holder.content.querySelectorAll("li")) {
    const first = item.firstChild;
    if (first?.nodeType !== Node.TEXT_NODE) continue;
    const said = first.textContent ?? "";
    const task = /^\[( |x|X)\]\s/.exec(said);
    if (task === null) continue;
    const box = document.createElement("input");
    box.type = "checkbox";
    box.setAttribute("disabled", "");
    if (task[1] !== " ") box.setAttribute("checked", "");
    box.className = "task";
    first.textContent = said.slice(task[0].length);
    item.insertBefore(box, first);
    item.classList.add("task-item");
  }

  return holder.innerHTML;
}

/**
 * Every address the rendered text would let a reader follow, each once, in
 * the order written. An image's is left out: it is for following, never for
 * previewing, which would fetch it.
 */
export const links = remembered((text): readonly string[] => {
  const holder = document.createElement("template");
  holder.innerHTML = rendered(text);
  const hrefs = [
    ...holder.content.querySelectorAll("a[href]:not([data-image])"),
  ].map((link) => link.getAttribute("href") ?? "");
  return [...new Set(hrefs)];
});
