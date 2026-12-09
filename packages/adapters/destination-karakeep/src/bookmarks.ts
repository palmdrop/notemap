import type { DeliveredAsset, Delivery } from "@notemap/core";
import { attachedAssets, linkLines } from "@notemap/output-markdown";

/**
 * One bookmark a delivery makes. A link and a file carry words as their note;
 * text is the words themselves.
 */
export type KarakeepBookmark =
  | { readonly type: "link"; readonly url: string; readonly words: string }
  | { readonly type: "text"; readonly text: string }
  | {
      readonly type: "asset";
      readonly asset: DeliveredAsset;
      readonly assetType: AssetType;
      readonly words: string;
    };

export type AssetType = "image" | "pdf";

/** What a capture becomes: the bookmarks, in order, and the files none of them could hold. */
export type Rendered =
  | {
      readonly bookmarks: readonly KarakeepBookmark[];
      readonly left: readonly string[];
    }
  | { readonly refused: string };

/** A renderer answers what it would make, or why it makes nothing, which a preview reads as a delivery does. */
export type KarakeepRenderer = (delivery: Delivery) => Rendered;

export type KarakeepRenderers = Readonly<Record<string, KarakeepRenderer>>;

/** What a bookmark can be made from, as Karakeep's own list has it. */
const ASSET_TYPES: Readonly<Record<string, AssetType>> = {
  "image/gif": "image",
  "image/jpeg": "image",
  "image/png": "image",
  "image/webp": "image",
  "application/pdf": "pdf",
};

/**
 * Every line that is one link is its own link bookmark, and every image and
 * PDF its own file bookmark, links first. Where the words go is a guess, and a
 * person corrects it in Karakeep where it was wrong: words under a link are its
 * note, words above the first link are the first link's too, and where there is
 * no link they are the first file's note — or, with no file either, a text
 * bookmark of their own.
 */
export function renderNote(delivery: Delivery): Rendered {
  const { lead, links } = linkLines(textIn(delivery));
  const { kept, left } = filesOf(delivery);

  const linked = links.map((link, at): KarakeepBookmark => ({
    type: "link",
    url: link.url,
    words: at === 0 ? joined(lead, link.words) : link.words,
  }));
  const filed = kept.map(({ asset, assetType }, at): KarakeepBookmark => ({
    type: "asset",
    asset,
    assetType,
    words: links.length === 0 && at === 0 ? lead : "",
  }));

  if (linked.length > 0 || filed.length > 0) {
    return { bookmarks: [...linked, ...filed], left };
  }
  if (lead !== "") return { bookmarks: [{ type: "text", text: lead }], left };

  return {
    refused:
      left.length === 0
        ? "this capture holds nothing to keep"
        : `Karakeep keeps images and PDFs, and this capture carries only ${left.join(", ")}`,
  };
}

/** The attachments alone, one file bookmark each and no words. */
export function renderAssets(delivery: Delivery): Rendered {
  const { kept, left } = filesOf(delivery);
  if (kept.length === 0) {
    return {
      refused:
        left.length === 0
          ? "this capture carries no attachment to keep"
          : `Karakeep keeps images and PDFs, and this capture carries only ${left.join(", ")}`,
    };
  }

  return {
    bookmarks: kept.map(({ asset, assetType }) => ({
      type: "asset",
      asset,
      assetType,
      words: "",
    })),
    left,
  };
}

export function karakeepRenderers(): KarakeepRenderers {
  return { note: renderNote };
}

function filesOf(delivery: Delivery): {
  readonly kept: readonly {
    readonly asset: DeliveredAsset;
    readonly assetType: AssetType;
  }[];
  readonly left: readonly string[];
} {
  const kept: { asset: DeliveredAsset; assetType: AssetType }[] = [];
  const left: string[] = [];

  for (const asset of attachedAssets(delivery)) {
    const assetType = ASSET_TYPES[asset.asset.mime];
    if (assetType === undefined) left.push(asset.asset.filename);
    else kept.push({ asset, assetType });
  }

  return { kept, left };
}

function textIn(delivery: Delivery): string {
  const text = delivery.payload.content["text"];
  return typeof text === "string" ? text : "";
}

function joined(...parts: readonly string[]): string {
  return parts.filter((part) => part !== "").join("\n\n");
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

/** What the bookmarks could not carry, said in the delivery's own note. */
export function droppedBy(
  delivery: Delivery,
  left: readonly string[],
  carrying: "everything" | "assets" = "everything",
): string | undefined {
  const said: string[] = [];
  if (left.length > 0) {
    said.push(
      `${left.join(", ")} left out: Karakeep keeps images and PDFs as files`,
    );
  }
  if (carrying === "everything" && delivery.artifacts.length > 0) {
    said.push("artifacts are left out");
  }
  return said.length === 0 ? undefined : said.join("; ");
}
