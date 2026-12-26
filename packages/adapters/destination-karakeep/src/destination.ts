import {
  Rejected,
  Unusable,
  type Delivery,
  type DeliveredOutput,
  type DeliveryOutcome,
  type Destination,
  type DestinationKindAdapter,
  type PayloadTypeName,
} from "@notemap/core";
import {
  CREATE,
  PLACE_ASSETS,
  carriedTags,
  markdownOutput,
} from "@notemap/output-markdown";

import { createKarakeep, type Karakeep } from "./api";
import {
  appendedNote,
  ASSET_TYPES,
  droppedBy,
  renderAssets,
  type KarakeepBookmark,
  type KarakeepRenderers,
} from "./bookmarks";
import { karakeepCandidates, karakeepNaming } from "./candidates";
import {
  asKarakeepArguments,
  karakeepCapabilities,
  type KarakeepArguments,
} from "./capabilities";
import type { CredentialResolver } from "./credentials";
import { KeyRefused, Refused, Unreachable } from "./errors";
import { karakeepLocate } from "./locate";
import { asKarakeepSettings, karakeepSettings, KARAKEEP } from "./settings";

/** What the host wires: neither a renderer nor a credential is a person's setting. */
export type KarakeepDestinationConfig = {
  /** By payload type. A type with none is refused by core before a decision is made. */
  readonly renderers: KarakeepRenderers;
  /** Turns an account's name into its address and key. */
  readonly credentials: CredentialResolver;
  /** Names only: a key here is one `/v1` would answer with. */
  readonly accounts?: () => readonly string[];
};

export function createKarakeepDestination(
  config: KarakeepDestinationConfig,
): DestinationKindAdapter {
  const accepts = Object.keys(config.renderers) as PayloadTypeName[];

  const connect = async (
    account: string,
  ): Promise<{ readonly keep: Karakeep; readonly web: string }> => {
    const credential = await config.credentials(account);
    return { keep: createKarakeep(credential), web: credential.baseUrl };
  };
  const reach = async (account: string) => (await connect(account)).keep;

  return {
    name: KARAKEEP,
    label: "karakeep",
    unit: "bookmark",
    form: "bookmarks",
    // Asked each time: an account may be added while the daemon runs.
    get settingsSchema() {
      return karakeepSettings(config.accounts?.() ?? []);
    },

    /** Never touches the network: a destination is routable while Karakeep is asleep. */
    describe: (destination) => {
      if (asKarakeepSettings(destination.settings) === undefined) {
        return Promise.reject(unreadable(destination));
      }
      return Promise.resolve({ capabilities: karakeepCapabilities(accepts) });
    },

    deliver: async (destination, delivery, signal) => {
      const wanted = wanting(config.renderers, destination, delivery);
      if (wanted.kind === "refused") {
        return { kind: "rejected", detail: wanted.detail };
      }

      let keep: Karakeep;
      let web: string;
      try {
        ({ keep, web } = await connect(wanted.account));
      } catch (cause) {
        return { kind: "unreachable", detail: why(cause) };
      }

      const tags = carriedTags(delivery.tags, false);
      const made: Made[] = [];
      const said: string[] = [];

      // One bookmark at a time, each put in its list and tagged before the
      // next is made. A link a retry makes again is found rather than made, so
      // only a file or text bookmark that landed before a later one failed is
      // made twice.
      const refused: string[] = [];

      for (const bookmark of wanted.bookmarks) {
        let kept: Kept;
        try {
          kept = await keepIt(keep, bookmark, signal);
        } catch (cause) {
          const failed = failure(cause);
          if (failed.kind !== "rejected") return failed;
          // A refusal is most often about this one bookmark — a file too
          // large, or not what it said it was — so the rest are still tried.
          refused.push(
            wanted.bookmarks.length > 1
              ? `${labelOf(bookmark)}: ${failed.detail}`
              : failed.detail,
          );
          continue;
        }
        made.push({ bookmark, ...kept });

        // What follows is idempotent on Karakeep's side, and a refusal is said
        // rather than thrown: the bookmark is there.
        const named =
          wanted.bookmarks.length > 1 ? `${labelOf(bookmark)}: ` : "";
        if (kept.how !== undefined) said.push(`${named}${kept.how}`);

        if (wanted.args.list !== undefined) {
          try {
            await keep.addToList(wanted.args.list, kept.id, signal);
          } catch (cause) {
            const failed = failure(cause);
            if (failed.kind !== "rejected") return failed;
            said.push(`${named}not added to the list: ${failed.detail}`);
          }
        }

        if (tags.length > 0) {
          try {
            await keep.tag(kept.id, tags, signal);
          } catch (cause) {
            const failed = failure(cause);
            if (failed.kind !== "rejected") return failed;
            said.push(`${named}not tagged: ${failed.detail}`);
          }
        }
      }

      const [first] = made;
      if (first === undefined) {
        return { kind: "rejected", detail: refused.join("; ") };
      }

      // `rejected` claims nothing was delivered, so it cannot stand for a
      // delivery some of whose bookmarks are there.
      if (refused.length > 0) {
        said.unshift(
          `${String(refused.length)} of ${String(wanted.bookmarks.length)} bookmarks did not go: ${refused.join("; ")}`,
        );
      }

      // Two lines Karakeep reads as one link land on one bookmark.
      const ids = [...new Set(made.map((each) => each.id))];
      return {
        kind: "delivered",
        pointer: first.id,
        url: `${web}/dashboard/preview/${encodeURIComponent(first.id)}`,
        ...(ids.length > 1 ? { pointers: ids } : {}),
        output: outputOf(
          made.map((each) => each.bookmark),
          delivery,
          wanted,
          said,
        ),
      };
    },

    /**
     * Converts and reaches nothing, so it cannot know whether a link is already
     * kept: it shows the bookmarks new ones would be.
     */
    preview: async (destination, delivery) => {
      const wanted = wanting(config.renderers, destination, delivery);
      if (wanted.kind === "refused") throw new Rejected(wanted.detail);
      return outputOf(wanted.bookmarks, delivery, wanted, []);
    },

    candidates: karakeepCandidates(reach),
    naming: karakeepNaming(reach),
    locate: karakeepLocate(reach),

    /**
     * Who the key is, and the lists, so that a key missing either scope fails
     * here rather than at the first delivery. Writing is not something a check
     * can try without writing.
     */
    probe: async (destination, signal) => {
      const settings = asKarakeepSettings(destination.settings);
      if (settings === undefined) throw unreadable(destination);

      // `Unusable`, not `Rejected`: nothing was reached, so nothing refused.
      let keep: Karakeep;
      try {
        keep = await reach(settings.account);
      } catch (cause) {
        throw new Unusable(why(cause), { cause });
      }

      try {
        await keep.me(signal);
        await keep.lists(signal);
      } catch (cause) {
        if (cause instanceof KeyRefused || cause instanceof Refused) {
          throw new Rejected(why(cause), { cause });
        }
        throw cause;
      }
    },
  };
}

type Wanted =
  | {
      readonly kind: "wanted";
      readonly account: string;
      readonly args: KarakeepArguments;
      readonly bookmarks: readonly KarakeepBookmark[];
      /** The files no bookmark could hold. */
      readonly left: readonly string[];
      readonly carrying: "everything" | "assets";
    }
  | { readonly kind: "refused"; readonly detail: string };

/** Everything decided before anything is reached, so a delivery and a preview decide it once. */
function wanting(
  renderers: KarakeepRenderers,
  destination: Destination,
  delivery: Delivery,
): Wanted {
  const settings = asKarakeepSettings(destination.settings);
  if (settings === undefined) {
    return { kind: "refused", detail: why(unreadable(destination)) };
  }

  if (delivery.capability !== CREATE && delivery.capability !== PLACE_ASSETS) {
    return {
      kind: "refused",
      detail: `no capability named ${delivery.capability}`,
    };
  }

  const args = asKarakeepArguments(delivery.arguments);
  if (args === undefined) {
    return {
      kind: "refused",
      detail: `that is not a ${delivery.capability} argument set`,
    };
  }

  const carrying =
    delivery.capability === PLACE_ASSETS ? "assets" : "everything";
  const renderer =
    carrying === "assets" ? renderAssets : renderers[delivery.payload.type];
  if (renderer === undefined) {
    // Unreachable through core, which refuses a payload type `accepts` does
    // not name before a decision is made.
    return {
      kind: "refused",
      detail: `nothing turns a ${delivery.payload.type} into a bookmark`,
    };
  }

  const rendered = renderer(delivery);
  if ("refused" in rendered) {
    return { kind: "refused", detail: rendered.refused };
  }

  return {
    kind: "wanted",
    account: settings.account,
    args,
    bookmarks: rendered.bookmarks,
    left: rendered.left,
    carrying,
  };
}

/** The bookmark a delivery landed on, and how, where that is worth saying. */
type Kept = { readonly id: string; readonly how?: string };

type Made = Kept & { readonly bookmark: KarakeepBookmark };

/**
 * A link is looked up before anything is written. Creating one Karakeep
 * already keeps would resave it — moved to the top, unarchived, its note
 * replaced by whatever was sent — so a link already kept is only ever added to.
 */
async function keepIt(
  keep: Karakeep,
  bookmark: KarakeepBookmark,
  signal?: AbortSignal,
): Promise<Kept> {
  if (bookmark.type === "text") {
    return { id: (await keep.create(bookmark, signal)).id };
  }

  if (bookmark.type === "asset") {
    const { asset } = bookmark.asset;
    const uploaded = await keep.upload(
      {
        filename: asset.filename,
        mime: asset.mime,
        length: asset.bytes,
        bytes: await bookmark.asset.open(signal),
      },
      signal,
    );
    // What the bytes are, as Karakeep read them, and not what the file was
    // attached as: a PNG attached as a PDF is an image.
    const assetType = ASSET_TYPES[uploaded.contentType];
    if (assetType === undefined) {
      throw new Refused(
        `Karakeep read ${asset.filename} as ${uploaded.contentType}, which it keeps no bookmark of`,
      );
    }
    const made = await keep.create(
      {
        type: "asset",
        assetType,
        assetId: uploaded.id,
        fileName: asset.filename,
        ...(bookmark.words === "" ? {} : { note: bookmark.words }),
      },
      signal,
    );
    return { id: made.id };
  }

  const found = await keep.bookmarkFor(bookmark.url, signal);
  if (found === undefined) {
    const made = await keep.create(
      {
        type: "link",
        url: bookmark.url,
        ...(bookmark.words === "" ? {} : { note: bookmark.words }),
      },
      signal,
    );
    return { id: made.id };
  }

  const held = await keep.bookmark(found, signal);
  if (held === undefined) {
    // Deleted between the lookup and the read. The next attempt makes it anew.
    throw new Unreachable(
      "the bookmark keeping this link went while it was being read",
    );
  }

  const note = appendedNote(held.note, bookmark.words);
  if (note !== undefined) {
    await keep.setNote(found, note, signal);
    return {
      id: found,
      how: "added below the note of a bookmark already keeping this link",
    };
  }

  return {
    id: found,
    how:
      bookmark.words === ""
        ? "a bookmark already keeps this link, and it was left as it was"
        : "a bookmark already keeps this link, and its note already held these words",
  };
}

/** What a person would call one bookmark, in a note naming several. */
function labelOf(bookmark: KarakeepBookmark): string {
  if (bookmark.type === "link") return bookmark.url;
  if (bookmark.type === "asset") return bookmark.asset.asset.filename;
  return "the text";
}

/** The bookmarks as a person reads them back, and what they could not carry. */
function outputOf(
  bookmarks: readonly KarakeepBookmark[],
  delivery: Delivery,
  wanted: {
    readonly left: readonly string[];
    readonly carrying: "everything" | "assets";
  },
  said: readonly string[],
): DeliveredOutput {
  const dropped = droppedBy(delivery, wanted.left, wanted.carrying);
  const notes = [...said, ...(dropped === undefined ? [] : [dropped])];
  const body = bookmarks.map(readable).join("\n\n");

  return markdownOutput(
    `${body}\n`,
    notes.length === 0 ? undefined : notes.join("; "),
  );
}

function readable(bookmark: KarakeepBookmark): string {
  if (bookmark.type === "text") return bookmark.text;
  const head =
    bookmark.type === "link" ? bookmark.url : bookmark.asset.asset.filename;
  return bookmark.words === "" ? head : `${head}\n\n${bookmark.words}`;
}

/** Core checks settings against the schema first, so this is the two disagreeing. */
function unreadable(destination: Destination): Error {
  return new Error(`${destination.name} has no readable karakeep settings`);
}

/**
 * A key that was refused is `unreachable` to a delivery and `rejected` to a
 * probe: a delivery is right to retry one, the key having possibly just been
 * replaced, and a person asking now is owed the answer that it is wrong.
 */
function failure(cause: unknown): DeliveryOutcome {
  if (cause instanceof Unreachable || cause instanceof KeyRefused) {
    return { kind: "unreachable", detail: why(cause) };
  }
  return { kind: "rejected", detail: why(cause) };
}

function why(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
