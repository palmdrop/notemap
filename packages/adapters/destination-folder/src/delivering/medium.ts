/** A path inside the destination, as its medium names it. */
export type Located = {
  /** Relative to the root, in URL separators: what a pointer carries. */
  readonly relative: string;
};

export type Found =
  | { readonly kind: "file"; readonly bytes?: number }
  | { readonly kind: "folder" }
  /** Neither, or a way out of the destination: never read, never written over. */
  | { readonly kind: "other" };

/**
 * What a folder of notes is reached by. Throws `Refused` for what a later
 * attempt will find the same, and `Unreachable` for what it may not; anything
 * else it throws is taken for a refusal.
 */
export type Medium<Path extends Located, Version> = {
  /** Where `target`, a path somebody wrote, lands. `Refused` where it leaves the destination. */
  locate(target: string): Promise<Path>;
  /** `name`, one segment the sequence made, in `folder`. */
  child(folder: Path, name: string): Path;
  parent(path: Path): Path;

  look(path: Path, signal?: AbortSignal): Promise<Found | undefined>;
  /** The note as text, and what a later `replace` holds it to. */
  read(
    path: Path,
    signal?: AbortSignal,
  ): Promise<{ text: string; version: Version } | undefined>;
  /** A file's bytes as they arrive, for a digest. */
  open(
    path: Path,
    signal?: AbortSignal,
  ): Promise<AsyncIterable<Uint8Array> | undefined>;

  /** Written only where nothing is, making the folders it needs below the root. */
  create(
    path: Path,
    contents: string | AsyncIterable<Uint8Array>,
    signal?: AbortSignal,
  ): Promise<"written" | "taken">;
  /** Written only over the note `version` was read from. */
  replace(
    path: Path,
    contents: string,
    version: Version,
    signal?: AbortSignal,
  ): Promise<"written" | "changed">;
};
