import { homedir } from "node:os";
import { dirname } from "node:path";

import { v7 as uuidv7 } from "uuid";

import { createFilesystemBlobStore } from "@notemap/blob-fs";
import {
  ARENA,
  ARENA_ACCOUNT,
  arenaRenderers,
  asArenaCredential,
  createArenaDestination,
} from "@notemap/destination-arena";
import { createFilesystemDestination } from "@notemap/destination-fs";
import {
  asKarakeepCredential,
  createKarakeepDestination,
  KARAKEEP,
  KARAKEEP_ACCOUNT,
  karakeepRenderers,
} from "@notemap/destination-karakeep";
import {
  asWebdavCredential,
  createWebdavDestination,
  transportWarnings,
  WEBDAV,
  WEBDAV_ACCOUNT,
} from "@notemap/destination-webdav";
import { createFilesystemMirrorWriter } from "@notemap/mirror-fs";
import { createAjvSchemaValidator } from "@notemap/schema-ajv";
import type { Synchronous } from "@notemap/sqlite";
import { createSqlitePoolStore } from "@notemap/store-sqlite";
import {
  createPool,
  destinationRegistry,
  type Action,
  type ActionObserver,
  type BlobStore,
  type Clock,
  type Destinations,
  type IdGenerator,
  type MintableId,
  type MirrorWriter,
  type PayloadTypeName,
  type Pool,
  type PoolConfig,
  type PoolPorts,
  type Timestamp,
} from "@notemap/core";

import { createAccounts, type AccountKinds, type Accounts } from "./accounts";
import type { Logger } from "@notemap/log";
import { logAction } from "./log/actions";
import { destinationRenderers } from "./destinations/renderers";
import { renderersFor } from "./mirror/renderers";
import { createAuth } from "./auth";
import { createSqliteAuthStore } from "./auth/store";
import type { AuthStore } from "./auth/store/types";
import type { Account } from "./config/load";

export const systemClock: Clock = {
  now: () => new Date().toISOString() as Timestamp,
};

export const uuidV7Ids: IdGenerator = {
  next: <T extends MintableId>() => uuidv7() as T,
};

export type OpenPoolConfig = {
  /** The SQLite file. */
  readonly file: string;
  readonly config: PoolConfig;
  /** Where blobs go. Not optional: a pool that cannot store bytes cannot capture an image. */
  readonly assetRoot: string;
  /** Absent disables the mirror, and then capture enqueues nothing. */
  readonly mirrorRoot?: string;
  /**
   * The accounts a destination may name, whatever kind they are for. An adapter
   * closes over the resolver these make, so a secret reaches neither core nor
   * the pool — and a destination cannot name an address, only one of these.
   */
  readonly accounts?: Accounts;
  /** How hard the store writes a commit down, which the config file decides. */
  readonly synchronous: Synchronous;
  /** Told each action the pool records. Absent is a pool nobody listens to. */
  readonly log?: Logger;
  /** Told each action too, after the log: how the host reacts to what the pool did. */
  readonly heard?: (action: Action) => void;
};

/**
 * The pool, and the drivers the host keeps a handle on: it drives the mirror
 * writer and the delivery runner itself, and the blob store owns the layout a
 * rendering has to ask about.
 */
export type OpenPool = {
  readonly pool: Pool;
  readonly ports: PoolPorts;
  readonly blobs: BlobStore;
  readonly mirrorWriter?: MirrorWriter;
  readonly destinations: Destinations;
  /**
   * What the adapters wired here have to say about the accounts they were
   * given. Collected rather than printed, and collected here rather than where
   * it is printed: which kinds exist is this seam's knowledge and nothing
   * else's, so nothing above it names one.
   */
  readonly warnings: readonly string[];
};

/**
 * The one failure that cannot be logged is the log's own, and core rethrows an
 * observer's throw as an uncaught exception — so it is dropped here rather than
 * taking the daemon down over a line nobody will read anyway.
 */
function observing(
  log: Logger | undefined,
  heard: ((action: Action) => void) | undefined,
): ActionObserver | undefined {
  if (log === undefined && heard === undefined) return undefined;
  return {
    action: (action) => {
      try {
        if (log !== undefined) logAction(log, action);
        heard?.(action);
      } catch {
        // Nowhere left to say so.
      }
    },
  };
}

export function openPool(options: OpenPoolConfig): OpenPool {
  const blobs = createFilesystemBlobStore({ root: options.assetRoot });

  // Every payload type has a rendering, the fenced-JSON fallback being the
  // floor, so a folder takes everything the pool can hold.
  const everyPayloadType = options.config.payloadTypes.map(
    (type) => type.name as PayloadTypeName,
  );

  // Which paths are the daemon's own is the host's knowledge, not core's and
  // not the adapter's: the pool's directory (its WAL and SHM files live
  // beside it), the mirror and the assets. A vault over any of them is
  // destructive and nobody ever means it.
  const reserved = [
    dirname(options.file),
    options.assetRoot,
    ...(options.mirrorRoot === undefined ? [] : [options.mirrorRoot]),
  ];

  const renderers = destinationRenderers();
  const { accounts } = options;
  const schemas = createAjvSchemaValidator();

  const resolve = (kind: string, name: string) =>
    accounts === undefined
      ? Promise.reject(
          new Error(`no ${kind} account named ${name} is configured`),
        )
      : accounts.resolve(kind, name);
  const names = (kind: string) => () => accounts?.names(kind) ?? [];

  const destinations = destinationRegistry([
    createFilesystemDestination({
      renderers,
      accepts: everyPayloadType,
      reserved,
      // Read once, here: a relative root a person wrote means where the daemon
      // was started, which nothing may move under them afterwards.
      paths: { home: homedir(), relativeTo: process.cwd() },
    }),
    createWebdavDestination({
      renderers,
      accepts: everyPayloadType,
      credentials: (name) => resolve(WEBDAV, name).then(asWebdavCredential),
      accounts: names(WEBDAV),
    }),
    createArenaDestination({
      // Not `everyPayloadType`: what has a block form is the kind's own to
      // say, and core refuses the rest before a decision is made.
      renderers: arenaRenderers(),
      credentials: (name) => resolve(ARENA, name).then(asArenaCredential),
      accounts: names(ARENA),
    }),
    createKarakeepDestination({
      renderers: karakeepRenderers(),
      credentials: (name) => resolve(KARAKEEP, name).then(asKarakeepCredential),
      accounts: names(KARAKEEP),
    }),
  ]);

  const mirrorWriter =
    options.mirrorRoot === undefined
      ? undefined
      : createFilesystemMirrorWriter({
          root: options.mirrorRoot,
          // The blob layout is the blob driver's, so a rendering that points at
          // one asks rather than composing a second copy of the scheme.
          renderers: renderersFor(blobs.pathFor),
        });

  const store = createSqlitePoolStore({
    file: options.file,
    clock: systemClock,
    synchronous: options.synchronous,
  });

  const observer = observing(options.log, options.heard);

  const ports: PoolPorts = {
    store,
    work: store,
    clock: systemClock,
    ids: uuidV7Ids,
    schemas,
    blobs,
    ...(mirrorWriter === undefined ? {} : { mirrorWriter }),
    destinations,
    ...(observer === undefined ? {} : { observer }),
  };

  return {
    pool: createPool(options.config, ports),
    ports,
    blobs,
    ...(mirrorWriter === undefined ? {} : { mirrorWriter }),
    destinations,
    // What an account is reached over is the adapter's to judge; the host asks.
    warnings: transportWarnings(
      (accounts?.list() ?? [])
        .filter((account) => account.kind === WEBDAV)
        .map((account) => ({
          name: account.name,
          baseUrl: String(account.fields["baseUrl"]),
        })),
    ),
  };
}

type OpenAuthConfig = {
  file: string;
  synchronous: Synchronous;
};

type OpenAuthPorts = {
  clock: Clock;
  log?: Logger;
};

export const openAuth = (
  config: OpenAuthConfig,
  { clock, log }: OpenAuthPorts,
) => {
  const store = createSqliteAuthStore({
    file: config.file,
    synchronous: config.synchronous,
  });

  const auth = createAuth(store, {
    clock,
    ...(log === undefined ? {} : { log }),
  });

  return { auth, store };
};

type OpenAccountsConfig = {
  readonly store: AuthStore;
  readonly config: readonly Account[];
  readonly clock: Clock;
};

/** Refuses to open over a config account its kind would not take. */
export const openAccounts = ({ store, config, clock }: OpenAccountsConfig) =>
  createAccounts({
    kinds: ACCOUNT_SCHEMAS,
    schemas: createAjvSchemaValidator(),
    clock,
    store,
    config,
  });

/**
 * What an account of a given kind must carry besides its secret is that kind's
 * own, and this is where the daemon asks. Its kind, its name and where its
 * secret comes from are the host's, the same for every kind, so no schema
 * names them.
 */
export const ACCOUNT_SCHEMAS: AccountKinds = {
  [WEBDAV]: WEBDAV_ACCOUNT,
  [ARENA]: ARENA_ACCOUNT,
  [KARAKEEP]: KARAKEEP_ACCOUNT,
};
