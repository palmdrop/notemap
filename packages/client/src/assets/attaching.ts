import type { AssetId, Item } from "#api/types";
import { attachmentsIn, type Attachment } from "#capture/attachments";
import type { Operation, OperationId } from "#outbox/operations";
import type { ClientStore } from "#ports/store";
import type { Transport } from "#ports/transport";
import { withBlob, type ClientState } from "#state/cache";
import type { Writable } from "../observable/observable";
import { namedBy } from "#outbox/registry";
import { releasedBy } from "./released";
import type { Limits } from "./limits";

export type AttachingDeps = {
  readonly state: Writable<ClientState>;
  readonly store: ClientStore;
  readonly transport: Transport;
  readonly limits: Limits;
  readonly report: (error: unknown) => void;
  readonly mint: () => AssetId;
};

/** The bytes a person attaches, held by the store until an operation naming them leaves. */
export type Attaching = {
  attach(file: File): Promise<AssetId>;
  detach(asset: AssetId): Promise<void>;
  bytesOf(asset: AssetId): string;
  attachments(item: Pick<Item, "payload" | "assets">): readonly Attachment[];
  /**
   * A release that fails is reported rather than thrown: the operation has left
   * the outbox whether or not the bytes went, and failing here would hand back
   * a refusal for a capture the pool took.
   */
  release(operation: Operation, leaving: OperationId): Promise<void>;
};

function copied(file: File): Promise<File> {
  return file
    .arrayBuffer()
    .then((bytes) => new File([bytes], file.name, { type: file.type }));
}

export function createAttaching({
  state,
  store,
  transport,
  limits,
  report,
  mint,
}: AttachingDeps): Attaching {
  function bytesOf(asset: AssetId): string {
    return state.get().blobs.get(asset)?.url ?? transport.assetUrl(asset);
  }

  return {
    // A fresh id per call, not per file: nothing here replays an attachment, so
    // two calls over one file are two assets, as two uploads have always been.
    async attach(file) {
      const refusal = limits.refused(file);
      if (refusal !== undefined) throw refusal;

      const asset = mint();
      // Copied rather than referenced: a picker's `File` points at a file on
      // disk, which a capture that has not drained may outlive by days.
      await store.writeBlob(asset, await copied(file));

      const url = await store.blobUrl(asset);
      state.update((current) =>
        withBlob(current, asset, {
          mime: file.type,
          filename: file.name,
          bytes: file.size,
          ...(url === undefined ? {} : { url }),
        }),
      );

      return asset;
    },

    async detach(asset) {
      const named = state
        .get()
        .outbox.some((held) => namedBy(held.operation).includes(asset));
      if (named) return;

      state.update((current) => withBlob(current, asset, undefined));
      await store.removeBlob(asset);
    },

    bytesOf,

    attachments: (item) => attachmentsIn(item, state.get().blobs, bytesOf),

    async release(operation, leaving) {
      const queued = state.get().outbox.filter((held) => held.id !== leaving);
      for (const asset of releasedBy(operation, queued)) {
        state.update((current) => withBlob(current, asset, undefined));
        await store.removeBlob(asset).catch(report);
      }
    },
  };
}
