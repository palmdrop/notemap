import type {
  AssetId,
  AssetOutcome,
  AssetStoreRefusal,
  Pool,
  Result,
} from "@notemap/core";

import {
  contentDisposition,
  filenameFrom,
} from "../../assets/content-disposition";
import { dispositionFor } from "../../assets/disposition";
import { claimedDigest } from "../../assets/repr-digest";
import { RefusedUpload } from "../../assets/refused-upload";
import { guarded, type UploadLimits } from "../../assets/upload";
import { errorBody, statusIn } from "../shared/statuses";
import { ASSET_STATUS, ASSET_STORE_STATUS } from "./statuses";
import type {
  assetContentRoute,
  assetLimitsRoute,
  assetRoute,
  assetUploadRoute,
} from "./routes";
import type { Answer } from "../shared/sending";
import { webStream } from "../../utils/stream";

export type { UploadLimits };

export function assetUploadHandler(
  pool: Pool,
  limits: UploadLimits,
): Answer<typeof assetUploadRoute> {
  return async (context, { send, refuse }) => {
    const mime = context.req.header("content-type")?.trim() ?? "";
    if (mime === "") {
      return refuse({ kind: "unsupported-media-type", contentType: mime });
    }

    const filename = filenameFrom(context.req.header("content-disposition"));
    if (filename === undefined) return refuse({ kind: "missing-filename" });

    const header = context.req.header("repr-digest");
    const claimed = claimedDigest(header);
    if (claimed.kind === "unreadable") {
      return refuse({ kind: "bad-digest", digest: header ?? "" });
    }

    const id = (context.req.param("id") ?? "") as AssetId;

    let stored: Result<AssetOutcome, AssetStoreRefusal>;
    try {
      stored = await pool.assets.store(
        id,
        guarded(
          context.req.raw.body,
          limits.maxUploadBytes,
          claimed.kind === "sha-256" ? claimed.hex : undefined,
        ),
        { filename, mime },
      );
    } catch (cause) {
      if (cause instanceof RefusedUpload) return refuse(cause.refusal);
      throw cause;
    }

    if (stored.kind === "refused") {
      const status = statusIn(ASSET_STORE_STATUS, stored.refusal);
      return send(
        status,
        errorBody(stored.refusal),
        status === 503 ? { "retry-after": "1" } : undefined,
      );
    }

    const { asset } = stored.value;

    // No `Location` on a replay: the caller minted the id and knows where it is.
    return stored.value.kind === "stored"
      ? send(201, asset, {
          location: `/v1/assets/${encodeURIComponent(asset.id)}`,
        })
      : send(200, asset);
  };
}

export function assetLimitsHandler(
  limits: UploadLimits,
): Answer<typeof assetLimitsRoute> {
  return (_, { send }) => send(200, { maxUpload: limits.maxUploadBytes });
}

export function assetHandler(pool: Pool): Answer<typeof assetRoute> {
  return async (context, { send }) => {
    const id = (context.req.param("id") ?? "") as AssetId;
    const asset = await pool.assets.get(id);

    return asset === undefined
      ? send(404, errorBody({ kind: "no-such-asset", asset: id }))
      : send(200, asset);
  };
}

export function assetContentHandler(
  pool: Pool,
): Answer<typeof assetContentRoute> {
  return async (context, { send }) => {
    const id = (context.req.param("id") ?? "") as AssetId;
    const asset = await pool.assets.get(id);
    if (asset === undefined) {
      return send(404, errorBody({ kind: "no-such-asset", asset: id }));
    }

    const opened = await pool.assets.open(asset.id, context.req.raw.signal);
    if (opened.kind === "refused") {
      return send(
        statusIn(ASSET_STATUS, opened.refusal),
        errorBody(opened.refusal),
      );
    }

    // No `Content-Length`: it would come from the row, and a read never rehashes,
    // so a blob that drifted in size would advertise a length its bytes disagree
    // with — a truncated transfer, where a chunked one fails honestly.
    return new Response(webStream(opened.value), {
      status: 200,
      headers: {
        "content-type": asset.mime,
        "content-disposition": contentDisposition(
          dispositionFor(asset.mime),
          asset.filename,
        ),
        // An asset id names one blob forever, so a cached copy cannot go stale.
        etag: `"${asset.blob}"`,
        "cache-control": "private, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox",
      },
    });
  };
}
