import type { Client, ClientStore } from "@notemap/client";

import type { Config, Picker } from "#config/config";
import type { Place } from "#config/paths";
import type { Io } from "#system/io";
import type { Running } from "#system/run";

/** Everything a command reaches outside itself, so a test can stand in for it. */
export type Context = {
  readonly io: Io;
  readonly place: Place;
  readonly config: () => Promise<Config>;
  /** What `Ctrl+O` opens, read without the token. */
  readonly picker: () => Promise<Picker>;
  /** A client over the store, closed by whoever opened it. */
  readonly open: (config: Config) => Client;
  /** A client for asking the pool something, over memory, so it never races a capture for the store. */
  readonly ask: (config: Config) => Client;
  /** The store alone, for what is read without a client. */
  readonly store: () => ClientStore;
  readonly stdin: {
    readonly isTerminal: boolean;
    readonly read: () => Promise<string>;
  };
  readonly run: Running;
  readonly clipboard: () => Promise<File | undefined>;
  /** The clipboard's words, or nothing where it holds none. */
  readonly clipboardText: () => Promise<string | undefined>;
  /** The text as the editor left it, or nothing where it was left failing. */
  readonly edit: (text: string) => Promise<string | undefined>;
};
