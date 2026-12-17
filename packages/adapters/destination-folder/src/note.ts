import type { Delivery } from "@notemap/core";
import {
  conversionOf,
  fileOf,
  frontmatterModeOf,
  hashtagsOf,
  insertUnder,
  renderNote,
  triggerTagsOf,
  type FrontmatterMode,
  type Note,
  type Renderers,
} from "@notemap/output-markdown";

/** The destination's own frontmatter and tags settings travel with the renderers; a delivery's arguments beat them. */
export type Wiring = {
  readonly renderers: Renderers;
  readonly frontmatter?: FrontmatterMode;
  readonly hashtags?: boolean;
};

export function wiringOf(
  renderers: Renderers,
  settings: {
    readonly frontmatter?: FrontmatterMode | undefined;
    readonly hashtags?: boolean | undefined;
  },
): Wiring {
  return {
    renderers,
    ...(settings.frontmatter === undefined
      ? {}
      : { frontmatter: settings.frontmatter }),
    ...(settings.hashtags === undefined ? {} : { hashtags: settings.hashtags }),
  };
}

/**
 * Rendered for `folder`, the folder the note lands in as the *vault* names it.
 * Where the destination sits on its medium is the adapter's business: a note
 * carrying `/var/lib/notemap/vaults/…` would be carrying the daemon's
 * filesystem into somebody's vault.
 */
export function renderInto(
  wiring: Wiring,
  delivery: Delivery,
  folder: string,
  assets: ReadonlyMap<string, string>,
): Note {
  return renderNote(
    wiring.renderers,
    delivery,
    { directory: folder, assets },
    {
      conversion: conversionOf(delivery.arguments),
      frontmatter: frontmatterModeOf(delivery.arguments, wiring.frontmatter),
      hashtags: hashtagsOf(delivery.arguments, wiring.hashtags),
      triggerTags: triggerTagsOf(delivery.arguments),
    },
  );
}

/** A note as a create writes it. */
export function whole(note: Note): string {
  return fileOf(note.frontmatter, note.body);
}

/** A note as an append writes it where there is none, heading and all. */
export function fresh(note: Note, heading?: string): string {
  return fileOf(note.frontmatter, insertUnder("", note.body, heading).file);
}

/** Absent rather than `undefined`, so a note that lost nothing has no field for it. */
export function said(note: Note): { dropped?: string } {
  return note.dropped === undefined ? {} : { dropped: note.dropped };
}

/** The folder a note is in, as the vault names it: empty for the root. */
export function folderOf(relative: string): string {
  return relative.split("/").slice(0, -1).join("/");
}
