import type { RefusalOf } from "../../types";

type UploadRefusal = RefusalOf<"asset-too-large" | "digest-mismatch">;

/** Thrown out of the body stream, so an upload refused mid-flight stores nothing. */
export class RefusedUpload extends Error {
  readonly refusal: UploadRefusal;

  constructor(refusal: UploadRefusal) {
    super(refusal.kind);
    this.name = "RefusedUpload";
    this.refusal = refusal;
  }
}
