import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import { BODY_STATUS, UPLOAD_STATUS } from "../shared/statuses";
import { ASSET_STATUS, ASSET_STORE_STATUS } from "./statuses";
import { assetSchema } from "../shared/schemas/item";
import { errorResponse } from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

const assetId = z.object({
  id: z.string().openapi({ param: { name: "id", in: "path" } }),
});

export const assetUploadRoute = createRoute({
  method: "put",
  path: "/v1/assets/{id}",
  security: SIGNED_IN,
  summary: "Upload bytes under an id the caller mints",
  description:
    "The body is the bytes, raw — not `multipart/form-data`. `Content-Type` is the asset's media type and is served back verbatim; `Content-Disposition` carries the filename, which is stored exactly as given. Anything may be uploaded; what may be rendered in place is decided on the way out. The id is the uploader's, so an upload may be repeated: the same bytes under the same name and media type answer the asset already stored.",
  request: {
    params: assetId,
    headers: z.object({
      "content-disposition": z.string().openapi({
        description:
          "`attachment; filename=\"photo.png\"`, or `filename*=UTF-8''…`.",
        example: 'attachment; filename="photo.png"',
      }),
      "repr-digest": z.string().optional().openapi({
        description:
          "RFC 9530. Recomputed over the bytes received and refused on mismatch. Only `sha-256` is understood; any other algorithm is ignored.",
        example: "sha-256=:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=:",
      }),
    }),
    body: {
      required: true,
      content: { "*/*": { schema: z.string().openapi({ format: "binary" }) } },
    },
  },
  responses: {
    200: {
      description:
        "That id already names this asset. Nothing was stored, and no `Location` is sent: the caller minted it.",
      content: { [JSON_MEDIA_TYPE]: { schema: assetSchema } },
    },
    201: {
      description: "Stored. `Location` names the asset.",
      headers: z.object({
        Location: z.string().openapi({ example: "/v1/assets/0198f0c2-..." }),
      }),
      content: { [JSON_MEDIA_TYPE]: { schema: assetSchema } },
    },
    409: errorResponse(
      "That id already names an asset with different bytes, a different filename or a different media type.",
      409,
      ASSET_STORE_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the configured limit. Nothing was stored.",
      413,
      UPLOAD_STATUS,
    ),
    415: errorResponse("The request carried no media type.", 415, BODY_STATUS),
    422: errorResponse(
      "The upload was understood and declined. Nothing was stored.",
      422,
      UPLOAD_STATUS,
    ),
    503: {
      ...errorResponse(
        "The bytes matched a blob already held, which was reclaimed before the asset could name it. Nothing was stored; send the same upload again.",
        503,
        ASSET_STORE_STATUS,
      ),
      headers: z.object({
        "Retry-After": z.string().openapi({ example: "1" }),
      }),
    },
  },
});

export const assetLimitsRoute = createRoute({
  method: "get",
  path: "/v1/assets/limits",
  security: SIGNED_IN,
  summary: "What an upload may be",
  description:
    "What this install allows an upload, so a caller can refuse a file before it holds or sends it rather than learn it from a `413`. `maxUpload` is the same number, in the same unit, as that refusal's `max`.",
  responses: {
    200: {
      description: "The limits.",
      content: {
        [JSON_MEDIA_TYPE]: {
          schema: z
            .object({
              maxUpload: z.number().int().positive().openapi({
                description: "The largest body an upload may carry, in bytes.",
                example: 268435456,
              }),
            })
            .openapi("AssetLimits"),
        },
      },
    },
  },
});

export const assetRoute = createRoute({
  method: "get",
  path: "/v1/assets/{id}",
  security: SIGNED_IN,
  summary: "Read one asset",
  request: { params: assetId },
  responses: {
    200: {
      description: "The asset.",
      content: { [JSON_MEDIA_TYPE]: { schema: assetSchema } },
    },
    404: errorResponse("No asset has that id.", 404, ASSET_STATUS),
  },
});

export const assetContentRoute = createRoute({
  method: "get",
  path: "/v1/assets/{id}/content",
  security: SIGNED_IN,
  summary: "Read an asset's bytes",
  description:
    "The recorded media type, served honestly, with `nosniff` and a sandbox CSP. `Content-Disposition` is `inline` for media that cannot execute and `attachment` for everything else. `ETag` is the blob hash, and the response is immutable: an asset id names one blob forever.",
  request: { params: assetId },
  responses: {
    200: {
      description: "The bytes.",
      headers: z.object({
        ETag: z.string().openapi({ example: '"e3b0c44298fc1c14..."' }),
        "Content-Disposition": z
          .string()
          .openapi({ example: 'inline; filename="photo.png"' }),
      }),
      content: { "*/*": { schema: z.string().openapi({ format: "binary" }) } },
    },
    404: errorResponse(
      "No asset has that id, or its blob is gone from disk.",
      404,
      ASSET_STATUS,
    ),
  },
});
