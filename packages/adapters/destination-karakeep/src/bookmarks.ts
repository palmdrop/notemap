import type { Delivery } from "@notemap/core";
import { attachedAssets, leadingLink } from "@notemap/output-markdown";

/**
 * What a delivery becomes in Karakeep. A link keeps the capture's other words
 * as its note; text is the whole of them.
 */
export type KarakeepBookmark =
  | { readonly type: "link"; readonly url: string; readonly words: string }
  | { readonly type: "text"; readonly text: string };

/**
 * A renderer answers the bookmark, or why there is none. A refusal is a
 * string rather than a throw because a preview and a delivery read it the same
 * way.
 */
export type KarakeepRenderer = (
  delivery: Delivery,
) => KarakeepBookmark | { readonly refused: string };

export type KarakeepRenderers = Readonly<Record<string, KarakeepRenderer>>;

export function renderNote(
  delivery: Delivery,
): KarakeepBookmark | { readonly refused: string } {
  if (attachedAssets(delivery).length > 0) {
    return { refused: "a Karakeep destination does not take attachments yet" };
  }

  const text = textIn(delivery);
  const link = leadingLink(text);
  if (link !== undefined) {
    return { type: "link", url: link.url, words: link.rest };
  }

  if (text === "") return { refused: "this capture holds nothing to keep" };
  return { type: "text", text };
}

export function karakeepRenderers(): KarakeepRenderers {
  return { note: renderNote };
}

function textIn(delivery: Delivery): string {
  const text = delivery.payload.content["text"];
  return typeof text === "string" ? text.trim() : "";
}

export const SEAM = "---";

/**
 * The note a bookmark already kept ends up with, or `undefined` where there is
 * nothing to write. Never a replacement: the words go after what is there, under
 * a rule. Words the note already holds are not added again, which is what lets a
 * retried delivery land on its own earlier write.
 */
export function appendedNote(
  existing: string | null | undefined,
  words: string,
): string | undefined {
  if (words === "") return undefined;

  const held = (existing ?? "").trimEnd();
  if (held === "") return words;
  if (held.includes(words)) return undefined;

  return `${held}\n\n${SEAM}\n\n${words}`;
}

/** What a bookmark could not carry, said in the delivery's own note. */
export function droppedBy(delivery: Delivery): string | undefined {
  return delivery.artifacts.length > 0 ? "artifacts are left out" : undefined;
}
