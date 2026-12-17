import type {
  Destination,
  DestinationKindAdapter,
  PayloadTypeName,
} from "@notemap/core";
import type { FrontmatterMode, Renderers } from "@notemap/output-markdown";

/** One destination of the kind under test, over an empty folder that is there. */
export type Folder = {
  readonly kind: DestinationKindAdapter;
  readonly destination: Destination;
  /** What the folder holds at a path relative to its root, or `undefined`. */
  read(path: string): Promise<string | undefined>;
  bytesOf(path: string): Promise<Uint8Array | undefined>;
  /** Somebody else's file, put there by them, folders and all. */
  write(path: string, content: string | Uint8Array): Promise<void>;
  makeFolder(path: string): Promise<void>;
  /** Every file under the root, relative to it, sorted. */
  files(): Promise<readonly string[]>;
  close(): Promise<void>;
};

export type FolderOptions = {
  readonly accepts: readonly PayloadTypeName[];
  readonly renderers?: Renderers;
  readonly frontmatter?: FrontmatterMode;
  readonly hashtags?: boolean;
};

export type FolderFixture = {
  readonly name: string;
  /** Tests by title that this kind does not pass yet, skipped for it. */
  readonly unmet?: readonly string[];
  open(options: FolderOptions): Promise<Folder>;
};
