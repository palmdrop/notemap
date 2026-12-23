import {
  layOut,
  type Earlier,
  type Fixture,
  type FixtureCapture,
  type FixtureNote,
  type LaidOut,
} from "./fixtures.ts";
import { httpAt, HttpFailure, type Http } from "./http.ts";
import { picture, type Size } from "./picture.ts";
import type {
  CaptureOutcome,
  DestinationDescription,
  Destinations,
  RoutingRecords,
} from "./types.ts";

export type SeedOptions = {
  readonly source?: string;
  readonly imageSource?: string;
  readonly payloadType?: string;
  readonly imageSlot?: string;
  readonly capability?: string;
  /** The folder, under a destination's root, a routed item is sent to. */
  readonly directory?: string;
  /** Shifts every id and time, so a second seeding adds instead of matching. Refused with a fixture. */
  readonly offset?: number;
  /** Signs in first, for a daemon that holds a credential. Absent sends no credential at all. */
  readonly password?: string;
  /** Who signs in. The daemon's own default where absent. */
  readonly name?: string;
  /**
   * Destinations and templates to make before seeding. Where one is given,
   * routing is by trigger tag, one capture per template, rather than one item
   * per destination the pool already held.
   */
  readonly fixture?: Fixture;
  /** What a fixture's `daysAgo` counts back from. The clock where absent. */
  readonly now?: number;
  readonly fetch?: typeof globalThis.fetch;
};

/** What was seeded, by the state it was left in. */
export type Seeded = {
  readonly queued: readonly string[];
  readonly processed: readonly string[];
  readonly archived: readonly string[];
  readonly withImage: { readonly item: string; readonly asset: string };
  readonly routed: readonly {
    readonly item: string;
    readonly destination: string;
  }[];
};

/** What a capture of the seed's own words carries beyond them. */
type Said = {
  readonly tags?: readonly string[];
  readonly arguments?: Payload["arguments"];
  readonly when?: Earlier;
  /** A link under the fixture's `links`. */
  readonly link?: boolean;
};

type Capture = (
  index: number,
  payload: Payload,
  from?: string,
  when?: Earlier,
) => Promise<string>;

type Payload = {
  readonly type: string;
  readonly content: Record<string, unknown>;
  readonly assets?: readonly { slot: string; asset: string }[];
  readonly tags?: readonly string[];
  /** By trigger tag, what the capture gives for the fields its template asks. */
  readonly arguments?: Readonly<
    Record<string, Readonly<Record<string, string>>>
  >;
};

const DEFAULT_NAME = "admin";

/**
 * Where each part of a fixture is captured from, so a fixture grown since a
 * pool was seeded keeps the ids it made the first time.
 */
const FIRED_FROM = 8;
const NOTES_FROM = 30;
const QUEUE_FROM = 100;

function checkFits(fixture: Fixture): void {
  if (fixture.templates.length > NOTES_FROM - FIRED_FROM) {
    throw new Error(
      `a fixture holds at most ${NOTES_FROM - FIRED_FROM} templates`,
    );
  }
  if ((fixture.notes?.length ?? 0) > QUEUE_FROM - NOTES_FROM) {
    throw new Error(`a fixture holds at most ${QUEUE_FROM - NOTES_FROM} notes`);
  }
}

const SAID = [
  "the reading list is a graveyard, not a plan",
  "check whether the sweeper races a capture that names the asset",
  "buy the good coffee, the cheap one is a false economy",
  "a note nobody processes is a note nobody wrote",
  "ask about the lease renewal before the end of the month",
  "the mirror is the backup; the database is the index",
];

const ALREADY_DONE = 409;

function idFor(index: number): string {
  return `0198f0c2-0000-7000-8000-${String(index).padStart(12, "0")}`;
}

/** A UUID variant apart from `idFor`'s, so an item and an asset never share an id. */
function assetIdFor(index: number): string {
  return `0198f0c2-0001-7000-8000-${String(index).padStart(12, "0")}`;
}

function timeFor(index: number): string {
  return `2026-08-01T09:${String(index % 60).padStart(2, "0")}:00.000Z`;
}

/** Never ahead of `now`: a capture made later today than the seed ran is made as it runs. */
function earlier(now: number, { daysAgo = 0, at = "12:00" }: Earlier): string {
  const [hours = 12, minutes = 0] = at.split(":").map(Number);
  const day = new Date(now);
  const then = Date.UTC(
    day.getUTCFullYear(),
    day.getUTCMonth(),
    day.getUTCDate() - daysAgo,
    hours,
    minutes,
  );
  return new Date(Math.min(then, now)).toISOString();
}

function isDated(when: Earlier | undefined): when is Earlier {
  return (
    when !== undefined && (when.daysAgo !== undefined || when.at !== undefined)
  );
}

/**
 * A repeat of a decision the pool has already recorded answers 409, which is
 * the pool agreeing rather than the seeding failing.
 */
async function unlessDone(act: () => Promise<unknown>): Promise<void> {
  try {
    await act();
  } catch (cause) {
    if (!(cause instanceof HttpFailure) || cause.status !== ALREADY_DONE) {
      throw cause;
    }
  }
}

/**
 * Fills a pool over `/v1`, and only over `/v1`: what it produces is what a
 * client could have produced. Capture is idempotent on `sourceItemId`, so
 * seeding the same pool twice matches what is already there.
 *
 * Routing needs destinations the daemon was configured with — the README says
 * what it expects to find, and what each one is left holding.
 */
export async function seed(
  baseUrl: string,
  options: SeedOptions = {},
): Promise<Seeded> {
  const http = httpAt(baseUrl, options.fetch);
  const offset = options.offset ?? 0;
  const now = options.now ?? Date.now();
  const fixture = options.fixture;
  if (fixture !== undefined && offset !== 0) {
    throw new Error("an offset and a fixture together would share ids");
  }
  if (fixture !== undefined) checkFits(fixture);

  if (options.password !== undefined) {
    await http.signIn(options.name ?? DEFAULT_NAME, options.password);
  }
  const laid = fixture === undefined ? undefined : await layOut(http, fixture);

  const linked = (text: string, index: number, link = false): string =>
    !link || fixture?.links === undefined
      ? text
      : `${text} ${fixture.links.replace(/\/+$/, "")}/${index + offset}`;

  const capture: Capture = async (
    index,
    payload,
    from = options.source ?? "web",
    when,
  ) => {
    const at = index + offset;
    const id = idFor(at);
    // A time counted back from `now` differs on every run, and the pool
    // refuses an id it holds captured at another time.
    if (isDated(when)) {
      const held = await http.find<{ id: string }>(`/v1/items/${id}`);
      if (held !== undefined) return held.id;
    }
    const outcome = await http.post<CaptureOutcome>("/v1/captures", {
      id,
      source: from,
      sourceItemId: `seed-${at}`,
      capturedAt: isDated(when) ? earlier(now, when) : timeFor(at),
      payload: {
        type: payload.type,
        content: payload.content,
        metadata: {},
        assets: payload.assets ?? [],
      },
      ...(payload.tags === undefined ? {} : { tags: payload.tags }),
      ...(payload.arguments === undefined
        ? {}
        : { arguments: payload.arguments }),
    });
    return outcome.item.id;
  };

  const said = (
    index: number,
    { tags, arguments: given, when, link }: Said = {},
  ): Promise<string> =>
    capture(
      index,
      {
        type: options.payloadType ?? "note",
        content: {
          text: linked(SAID[(index - 1) % SAID.length] ?? "", index, link),
        },
        ...(tags === undefined ? {} : { tags }),
        ...(given === undefined ? {} : { arguments: given }),
      },
      undefined,
      when,
    );

  // Before anything fires, so a template can file into what they hold.
  const written =
    laid === undefined
      ? []
      : await writeEach(
          http,
          capture,
          fixture?.notes ?? [],
          laid.destinations,
          options,
        );

  const queued = [
    await said(1, { link: true }),
    await said(2),
    ...(await queueEach(http, capture, linked, fixture?.queue ?? [], options)),
  ];

  const processed = await said(3);
  await unlessDone(() =>
    http.post(`/v1/items/${processed}/mark-processed`, {
      note: "pasted into the vault by hand",
    }),
  );

  const archived = await said(4);
  await unlessDone(() =>
    http.post(`/v1/items/${archived}/archive`, {
      reason: "read it, kept nothing",
    }),
  );

  const withImage = await captureAnImage(http, capture, options, 7);

  return {
    queued,
    processed: [processed],
    archived: [archived],
    withImage,
    routed:
      laid === undefined
        ? await routeEach(http, [await said(5), await said(6)], options)
        : [...written, ...(await fireEach(said, laid.templates, FIRED_FROM))],
  };
}

/**
 * Each note captured with its own words and routed where it belongs, by hand,
 * so the delivery is attempted at once. One already routed is left alone.
 */
async function writeEach(
  http: Http,
  capture: Capture,
  notes: readonly FixtureNote[],
  destinations: ReadonlyMap<string, string>,
  options: SeedOptions,
): Promise<readonly { item: string; destination: string }[]> {
  const sent: { item: string; destination: string }[] = [];

  for (const [at, note] of notes.entries()) {
    const destination = destinations.get(note.destination);
    if (destination === undefined) continue;

    const item = await capture(
      NOTES_FROM + at,
      {
        type: options.payloadType ?? "note",
        content: { text: note.text },
      },
      undefined,
      note,
    );
    const records = await http.get<RoutingRecords>(`/v1/items/${item}/routing`);
    if (records.values.length === 0) {
      await http.post(`/v1/items/${item}/route`, {
        destination,
        capability: note.capability,
        arguments: note.arguments,
      });
    }
    sent.push({ item, destination });
  }

  return sent;
}

/**
 * One capture per template, carrying its trigger tag, so the pool routes it.
 * A capture already made matches rather than firing a second time.
 */
async function fireEach(
  said: (index: number, extra?: Said) => Promise<string>,
  templates: readonly LaidOut[],
  from: number,
): Promise<readonly { item: string; destination: string }[]> {
  const sent: { item: string; destination: string }[] = [];

  for (const [at, { fixture, held }] of templates.entries()) {
    const tag = held.triggerTag;
    if (tag === undefined) continue;
    const item = await said(from + at, {
      tags: [tag],
      ...(fixture.firedWith === undefined
        ? {}
        : { arguments: { [tag]: fixture.firedWith } }),
      when: fixture,
      link: fixture.link ?? false,
    });
    sent.push({ item, destination: held.destination });
  }

  return sent;
}

async function queueEach(
  http: Http,
  capture: Capture,
  linked: (text: string, index: number, link?: boolean) => string,
  queue: readonly FixtureCapture[],
  options: SeedOptions,
): Promise<readonly string[]> {
  const made: string[] = [];
  for (const [at, one] of queue.entries()) {
    const index = QUEUE_FROM + at;
    const asset =
      one.picture === undefined
        ? undefined
        : await uploadPicture(http, options, index, one.picture);
    made.push(
      await capture(
        index,
        {
          type: options.payloadType ?? "note",
          content: { text: linked(one.text, index, one.link) },
          ...(asset === undefined
            ? {}
            : { assets: [{ slot: options.imageSlot ?? "000", asset }] }),
          ...(one.tags === undefined ? {} : { tags: one.tags }),
        },
        undefined,
        one,
      ),
    );
  }
  return made;
}

/** The id is the seeder's, so a second seeding replays the same upload rather than making a second asset. */
async function uploadPicture(
  http: Http,
  options: SeedOptions,
  index: number,
  size: Size,
): Promise<string> {
  // `capture` shifts an index by the offset itself; the asset id is minted
  // here, so it is shifted here.
  const at = index + (options.offset ?? 0);
  const asset = assetIdFor(at);
  await http.upload(
    asset,
    `picture-${String(at)}.png`,
    "image/png",
    picture(size, at),
  );
  return asset;
}

async function captureAnImage(
  http: Http,
  capture: Capture,
  options: SeedOptions,
  index: number,
): Promise<{ item: string; asset: string }> {
  const asset = await uploadPicture(http, options, index, {
    width: 1200,
    height: 800,
  });

  const item = await capture(
    index,
    {
      type: options.payloadType ?? "note",
      content: { text: "the whiteboard, before anyone rubbed it out" },
      assets: [{ slot: options.imageSlot ?? "000", asset }],
    },
    options.imageSource ?? "web",
  );

  return { item, asset };
}

/**
 * One item per destination, by name: the pool's default order is ranked by
 * use, and routing here would change it under a second seeding. What a
 * destination can do is a second read, and one that cannot say is skipped:
 * routing to it is refused, because no arguments can be checked against nothing.
 */
async function routeEach(
  http: Http,
  items: readonly string[],
  options: SeedOptions,
): Promise<readonly { item: string; destination: string }[]> {
  const capability = options.capability ?? "create";
  const { values } = await http.get<Destinations>("/v1/destinations?by=name");
  const sent: { item: string; destination: string }[] = [];

  // An item is spent only when a destination takes it, so a skipped
  // destination leaves it for the next one rather than using it up.
  let next = 0;

  for (const destination of values) {
    const item = items[next];
    if (item === undefined) break;
    if (destination.retired) continue;

    const described = await http.get<DestinationDescription>(
      `/v1/destinations/${destination.id}/description`,
    );
    if (
      described.kind !== "described" ||
      !described.capabilities.some((each) => each.name === capability)
    ) {
      continue;
    }
    next += 1;

    const records = await http.get<RoutingRecords>(`/v1/items/${item}/routing`);
    if (records.values.length === 0) {
      await http.post(`/v1/items/${item}/route`, {
        destination: destination.id,
        capability,
        arguments: {
          directory: options.directory ?? "seeded",
          filename: `${item}.md`,
        },
      });
    }
    sent.push({ item, destination: destination.id });
  }

  return sent;
}
