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
import { CREATE, carriedTags, markdownOutput } from "@notemap/output-markdown";

import { createKarakeep, type Karakeep } from "./api";
import {
  appendedNote,
  droppedBy,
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

      let kept: Kept;
      try {
        kept = await keepIt(keep, wanted.bookmark, signal);
      } catch (cause) {
        return failure(cause);
      }

      // The bookmark is there now. What follows is idempotent on Karakeep's
      // side, so a retry is safe for a link — it finds its own bookmark — and a
      // refusal is said rather than thrown, `rejected` asserting nothing was
      // delivered when something was.
      const short: string[] = [];

      if (wanted.args.list !== undefined) {
        try {
          await keep.addToList(wanted.args.list, kept.id, signal);
        } catch (cause) {
          const failed = failure(cause);
          if (failed.kind !== "rejected") return failed;
          short.push(`not added to the list: ${failed.detail}`);
        }
      }

      const tags = carriedTags(delivery.tags, false);
      if (tags.length > 0) {
        try {
          await keep.tag(kept.id, tags, signal);
        } catch (cause) {
          const failed = failure(cause);
          if (failed.kind !== "rejected") return failed;
          short.push(`not tagged: ${failed.detail}`);
        }
      }

      return {
        kind: "delivered",
        pointer: kept.id,
        url: `${web}/dashboard/preview/${encodeURIComponent(kept.id)}`,
        output: outputOf(wanted.bookmark, delivery, [
          ...short,
          ...(kept.how === undefined ? [] : [kept.how]),
        ]),
      };
    },

    /**
     * Converts and reaches nothing, so it cannot know whether a link is already
     * kept: it shows the bookmark a new one would be.
     */
    preview: async (destination, delivery) => {
      const wanted = wanting(config.renderers, destination, delivery);
      if (wanted.kind === "refused") throw new Rejected(wanted.detail);
      return outputOf(wanted.bookmark, delivery, []);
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
      readonly bookmark: KarakeepBookmark;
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

  if (delivery.capability !== CREATE) {
    return {
      kind: "refused",
      detail: `no capability named ${delivery.capability}`,
    };
  }

  const args = asKarakeepArguments(delivery.arguments);
  if (args === undefined) {
    return { kind: "refused", detail: "that is not a create argument set" };
  }

  const renderer = renderers[delivery.payload.type];
  if (renderer === undefined) {
    // Unreachable through core, which refuses a payload type `accepts` does
    // not name before a decision is made.
    return {
      kind: "refused",
      detail: `nothing turns a ${delivery.payload.type} into a bookmark`,
    };
  }

  const bookmark = renderer(delivery);
  if ("refused" in bookmark)
    return { kind: "refused", detail: bookmark.refused };

  return { kind: "wanted", account: settings.account, args, bookmark };
}

/** The bookmark the delivery landed on, and how, where that is worth saying. */
type Kept = { readonly id: string; readonly how?: string };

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

/** The bookmark as a person reads it back, and what it could not carry. */
function outputOf(
  bookmark: KarakeepBookmark,
  delivery: Delivery,
  said: readonly string[],
): DeliveredOutput {
  const dropped = droppedBy(delivery);
  const notes = [...said, ...(dropped === undefined ? [] : [dropped])];
  const body =
    bookmark.type === "text"
      ? bookmark.text
      : [bookmark.url, ...(bookmark.words === "" ? [] : [bookmark.words])].join(
          "\n\n",
        );

  return markdownOutput(
    `${body}\n`,
    notes.length === 0 ? undefined : notes.join("; "),
  );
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
