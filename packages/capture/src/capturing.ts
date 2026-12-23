import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";

import type { AssetId, Client, ItemId, OperationId } from "@notemap/client";

import type { Supplied } from "./asked";
import { remaining } from "./outbox";

/**
 * What the pool reads an attachment as, which is what decides whether it comes
 * back as a picture. A path is all a shell outside the browser is handed, so
 * the suffix is all there is to say what the bytes are.
 */
const MEDIA_TYPES: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".md": "text/markdown",
};

/** A file on disk, or bytes already in hand, such as a clipboard's picture. */
export type Attachable = string | File;

/**
 * One file, its bytes read here and held by the store, so a capture made while
 * the pool is unreachable still has its attachments when the drain reaches
 * them.
 */
export async function attached(
  client: Client,
  file: Attachable,
): Promise<AssetId> {
  if (typeof file !== "string") return client.attach(file);

  const bytes = await readFile(file);
  const type = MEDIA_TYPES[extname(file).toLowerCase()];
  return client.attach(
    new File([bytes], basename(file), type === undefined ? {} : { type }),
  );
}

export type Capturing = {
  readonly channel: string;
  readonly text: string;
  readonly files: readonly Attachable[];
  readonly tags: readonly string[];
  /** By trigger tag, values for what its template asks. */
  readonly arguments?: Supplied;
};

/** `captured` is in the outbox and safe; `refused` kept nothing. */
export type Captured =
  | {
      readonly kind: "captured";
      readonly item: ItemId;
      readonly operation: OperationId;
    }
  | { readonly kind: "refused"; readonly error: unknown };

/**
 * Attaches every file in the order it was given, then captures, the tags and
 * what their templates ask travelling with it as one operation.
 *
 * Bytes attached for a capture that never happened are let go of: a capture
 * the pool refuses later keeps them, its outbox entry being the only copy of
 * what it carried, and `detach` leaves those alone.
 */
export async function capturing(
  client: Client,
  { channel, text, files, tags, arguments: supplied = {} }: Capturing,
): Promise<Captured> {
  // Pushed one at a time, so a file that cannot be held leaves the ones before
  // it to let go of rather than out of reach.
  const held: AssetId[] = [];

  try {
    for (const file of files) held.push(await attached(client, file));
    const given = Object.fromEntries(
      Object.entries(supplied).filter(([tag]) => tags.includes(tag)),
    );
    const captured = await client.capture({
      channel,
      text,
      ...(held.length === 0 ? {} : { assets: held }),
      ...(tags.length === 0 ? {} : { tags }),
      ...(Object.keys(given).length === 0 ? {} : { arguments: given }),
    });
    return {
      kind: "captured",
      item: captured.item.id,
      operation: captured.operation,
    };
  } catch (error) {
    for (const asset of held) await client.detach(asset).catch(() => undefined);
    return { kind: "refused", error };
  }
}

/** Whether what was captured reached the pool, rather than only the outbox. */
export async function landing(client: Client): Promise<boolean> {
  return (await remaining(client)) === 0;
}
