import type {
  DeliveredAsset,
  DeliveredOutput,
  Delivery,
  DeliveryOutcome,
} from "@notemap/core";
import { linkTo, type Renderer } from "@notemap/output-markdown";
import { afterEach, expect, it } from "vitest";

import { bytes, deliveredAsset, IMAGE, TEXT } from "../builders";
import type { Folder, FolderFixture, FolderOptions } from "../folder";

const renderText: Renderer = (each) => ({
  body: `${String(each.payload.content["text"] ?? "")}\n`,
});

/** Links every asset it was handed, so the names they landed under are visible. */
export const renderWithAssets: Renderer = (_each, where) => ({
  body: [...where.assets.values()]
    .map((name) => `![](${linkTo(name)})`)
    .join("\n"),
});

/** A folder, and the kind bound to its destination row. */
export type Opened = Folder & {
  deliver(delivery: Delivery): Promise<DeliveryOutcome>;
  preview(delivery: Delivery): Promise<DeliveredOutput>;
};

/** Opens folders for the tests of one `describe`, and closes each after its test. */
export function opener(
  fixture: FolderFixture,
): (options?: Partial<FolderOptions>) => Promise<Opened> {
  const opened: Folder[] = [];

  afterEach(async () => {
    await Promise.all(opened.splice(0).map((each) => each.close()));
  });

  return async (options = {}) => {
    const folder = await fixture.open({
      accepts: [TEXT, IMAGE],
      renderers: { [TEXT]: renderText },
      ...options,
    });
    opened.push(folder);

    return {
      ...folder,
      deliver: (each) => folder.kind.deliver(folder.destination, each),
      preview: (each) =>
        folder.kind.preview?.(folder.destination, each) ??
        Promise.reject(new Error("the kind offers no preview")),
    };
  };
}

export function delivered(
  outcome: DeliveryOutcome,
): DeliveryOutcome & { kind: "delivered" } {
  if (outcome.kind !== "delivered") {
    throw new Error(`not delivered: ${JSON.stringify(outcome)}`);
  }
  return outcome;
}

/** What the destination said it wrote, read back as text. */
export function outputOf(
  outcome: DeliveryOutcome,
): Promise<{ mediaType: string; text: string }> {
  return textOf(delivered(outcome).output);
}

export async function textOf(
  output: DeliveredOutput | undefined,
): Promise<{ mediaType: string; text: string }> {
  const content = output?.content;
  if (content === undefined) throw new Error("it answered no content");

  const chunks: Uint8Array[] = [];
  for await (const chunk of await content.open()) chunks.push(chunk);

  return {
    mediaType: content.mediaType,
    text: chunks.map((chunk) => new TextDecoder().decode(chunk)).join(""),
  };
}

export function rejected(outcome: DeliveryOutcome): void {
  expect(outcome.kind).toBe("rejected");
}

/** `it`, skipped where the fixture names the test among those it does not pass yet. */
export function unlessUnmet(
  fixture: FolderFixture,
): (title: string, test: () => Promise<void>) => void {
  return (title, test) => {
    (fixture.unmet?.includes(title) ? it.skip : it)(title, test);
  };
}

/**
 * An asset whose first opening is somebody writing into the folder. Assets are
 * opened after the note was read and before it is written, so this is
 * somebody saving in between.
 */
export function meanwhile(
  edit: () => Promise<void>,
): DeliveredAsset & { opens: () => number } {
  const asset = deliveredAsset("photo", "photo.png", bytes("PNG"));
  let edited = false;

  return {
    ...asset,
    open: async (signal?: AbortSignal) => {
      if (!edited) {
        edited = true;
        await edit();
      }
      return asset.open(signal);
    },
  };
}
