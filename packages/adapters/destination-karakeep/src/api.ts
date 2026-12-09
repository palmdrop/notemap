import type { KarakeepCredential } from "./credentials";
import { KeyRefused, Refused, Unreachable } from "./errors";

/** A bookmark as this adapter asks for one. No title: Karakeep reads the page itself. */
export type BookmarkInput =
  | { readonly type: "link"; readonly url: string; readonly note?: string }
  | { readonly type: "text"; readonly text: string }
  | {
      readonly type: "asset";
      readonly assetType: "image" | "pdf";
      readonly assetId: string;
      readonly fileName: string;
      readonly note?: string;
    };

/** A file to upload, its bytes read as they are sent. */
export type Upload = {
  readonly filename: string;
  readonly mime: string;
  /** How many bytes `bytes` yields, which the request must say before it sends them. */
  readonly length: number;
  readonly bytes: AsyncIterable<Uint8Array>;
};

/** A file Karakeep holds, and what it found the bytes to be. */
export type Uploaded = {
  readonly id: string;
  readonly contentType: string;
};

/** A bookmark read back, down to what a delivery needs from it. */
export type HeldBookmark = {
  readonly id: string;
  readonly note: string | null;
};

/** A list as `GET /lists` answers one, down to what a browse needs. */
export type KarakeepList = {
  readonly id: string;
  readonly name: string;
  /** Null at the top, and for a list somebody else owns. */
  readonly parentId: string | null;
  readonly type: "manual" | "smart";
  readonly userRole: string;
};

export type Karakeep = {
  /** Who the key is. Asked by a check, which is all `users:read` is needed for. */
  me(signal?: AbortSignal): Promise<{ readonly id: string }>;
  /** Every list the user can see, their own and those shared with them, in one answer. */
  lists(signal?: AbortSignal): Promise<readonly KarakeepList[]>;
  /** The bookmark already keeping this link, matched as Karakeep normalises one. */
  bookmarkFor(url: string, signal?: AbortSignal): Promise<string | undefined>;
  bookmark(id: string, signal?: AbortSignal): Promise<HeldBookmark | undefined>;
  create(input: BookmarkInput, signal?: AbortSignal): Promise<HeldBookmark>;
  setNote(id: string, note: string, signal?: AbortSignal): Promise<void>;
  /** The file's bytes, kept by Karakeep until a bookmark is made of them. */
  upload(file: Upload, signal?: AbortSignal): Promise<Uploaded>;
  /** Idempotent on Karakeep's side: a bookmark already in the list answers as one added. */
  addToList(list: string, id: string, signal?: AbortSignal): Promise<void>;
  /** Missing tags are made; attached ones are left as they are. */
  tag(
    id: string,
    names: readonly string[],
    signal?: AbortSignal,
  ): Promise<void>;
  /** The IDs of the lists a bookmark is in. `undefined` where the bookmark is gone. */
  listsOf(
    id: string,
    signal?: AbortSignal,
  ): Promise<readonly string[] | undefined>;
};

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const TIMED_OUT = 408;
const RATE_LIMITED = 429;
const SERVER_FAULT = 500;

/** How much of a refusal's body is worth carrying into a detail. */
const SAID_LIMIT = 200;

export function createKarakeep(credential: KarakeepCredential): Karakeep {
  const api = `${credential.baseUrl}/api/v1`;

  const send = async (
    method: string,
    path: string,
    init: {
      body?: unknown;
      /** Sent as it is read, under these headers. */
      stream?: {
        readonly body: AsyncIterable<Uint8Array>;
        readonly headers: Readonly<Record<string, string>>;
      };
      signal?: AbortSignal | undefined;
      /** A status read as an answer rather than thrown on: asking after something gone. */
      absent?: number;
    } = {},
  ): Promise<Response | undefined> => {
    const url = `${api}${path}`;
    let response: Response;

    try {
      response = await fetch(url, {
        method,
        headers: {
          authorization: `Bearer ${credential.key}`,
          accept: "application/json",
          ...(init.body === undefined
            ? {}
            : { "content-type": "application/json" }),
          ...init.stream?.headers,
        },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        ...(init.stream === undefined
          ? {}
          : { body: init.stream.body, duplex: "half" }),
        // The key is attached to this request and to nothing else. A redirect
        // followed automatically would carry it wherever the answer pointed.
        redirect: "manual",
        ...(init.signal === undefined ? {} : { signal: init.signal }),
      } as RequestInit);
    } catch (cause) {
      throw new Unreachable(`${method} ${url}: ${why(cause)}`, { cause });
    }

    if (response.status >= 300 && response.status < 400) {
      void response.body?.cancel();
      throw new Unreachable(
        `${url} answered ${response.status} to ${method}, and a key is never carried to ${response.headers.get("location") ?? "wherever that points"}`,
      );
    }

    if (!response.ok) {
      if (response.status === init.absent) {
        void response.body?.cancel();
        return undefined;
      }
      throw failure(response.status, `${method} ${path}`, await said(response));
    }

    return response;
  };

  const asked = async (...args: Parameters<typeof send>): Promise<Response> => {
    const response = await send(...args);
    if (response === undefined) {
      throw new Unreachable(
        `Karakeep answered nothing to ${args[0]} ${args[1]}`,
      );
    }
    return response;
  };

  const json = async (response: Response): Promise<unknown> => {
    try {
      return await response.json();
    } catch (cause) {
      throw new Unreachable("Karakeep answered something that is not JSON", {
        cause,
      });
    }
  };

  const heldIn = (body: unknown): HeldBookmark => {
    const id = at(body, "id");
    if (typeof id !== "string" || id === "") {
      // It may well have been written, so this is not a refusal.
      throw new Unreachable("Karakeep answered no bookmark id");
    }
    const note = at(body, "note");
    return { id, note: typeof note === "string" ? note : null };
  };

  return {
    me: async (signal) => {
      const id = at(
        await json(await asked("GET", "/users/me", { signal })),
        "id",
      );
      if (typeof id !== "string") {
        throw new Unreachable("Karakeep answered no user for this key");
      }
      return { id };
    },

    lists: async (signal) => {
      const body = await json(await asked("GET", "/lists", { signal }));
      const lists = at(body, "lists");
      return (Array.isArray(lists) ? lists : []).flatMap((each) => {
        const list = listOf(each);
        return list === undefined ? [] : [list];
      });
    },

    bookmarkFor: async (url, signal) => {
      const body = await json(
        await asked(
          "GET",
          `/bookmarks/check-url?url=${encodeURIComponent(url)}`,
          { signal },
        ),
      );
      const id = at(body, "bookmarkId");
      return typeof id === "string" && id !== "" ? id : undefined;
    },

    bookmark: async (id, signal) => {
      const response = await send(
        "GET",
        `/bookmarks/${encodeURIComponent(id)}`,
        { signal, absent: NOT_FOUND },
      );
      return response === undefined ? undefined : heldIn(await json(response));
    },

    create: async (input, signal) =>
      heldIn(
        await json(await asked("POST", "/bookmarks", { body: input, signal })),
      ),

    setNote: async (id, note, signal) => {
      const response = await asked(
        "PATCH",
        `/bookmarks/${encodeURIComponent(id)}`,
        { body: { note }, signal },
      );
      void response.body?.cancel();
    },

    upload: async (file, signal) => {
      const body = await json(
        await asked("POST", "/assets", { stream: multipart(file), signal }),
      );
      const id = at(body, "assetId");
      const contentType = at(body, "contentType");
      if (
        typeof id !== "string" ||
        id === "" ||
        typeof contentType !== "string"
      ) {
        throw new Unreachable("Karakeep answered no asset id");
      }
      return { id, contentType };
    },

    addToList: async (list, id, signal) => {
      const response = await asked(
        "PUT",
        `/lists/${encodeURIComponent(list)}/bookmarks/${encodeURIComponent(id)}`,
        { signal },
      );
      void response.body?.cancel();
    },

    tag: async (id, names, signal) => {
      const response = await asked(
        "POST",
        `/bookmarks/${encodeURIComponent(id)}/tags`,
        {
          body: {
            tags: names.map((tagName) => ({ tagName, attachedBy: "human" })),
          },
          signal,
        },
      );
      void response.body?.cancel();
    },

    listsOf: async (id, signal) => {
      const response = await send(
        "GET",
        `/bookmarks/${encodeURIComponent(id)}/lists`,
        { signal, absent: NOT_FOUND },
      );
      if (response === undefined) return undefined;

      const lists = at(await json(response), "lists");
      return (Array.isArray(lists) ? lists : []).flatMap((each) => {
        const listId = at(each, "id");
        return typeof listId === "string" ? [listId] : [];
      });
    },
  };
}

/**
 * Everything Karakeep refuses about the request itself is permanent: retrying
 * cannot give a key a scope or bring back a list. `401` is the exception a
 * delivery reads differently, so it is thrown as itself.
 */
function failure(status: number, what: string, detail: string): Error {
  if (status === UNAUTHORIZED) {
    return new KeyRefused(`Karakeep refused the API key${detail}`);
  }
  if (status === FORBIDDEN) {
    return new Refused(
      `Karakeep refused ${what} with 403 — most often a key missing a scope this needs (bookmarks:readwrite, lists:readwrite, assets:readwrite, users:read), or a list you can only view${detail}`,
    );
  }
  if (status === NOT_FOUND) {
    return new Refused(
      `Karakeep answered 404 to ${what}${hint(what)}${detail}`,
    );
  }
  if (
    status === TIMED_OUT ||
    status === RATE_LIMITED ||
    status >= SERVER_FAULT
  ) {
    return new Unreachable(`Karakeep answered ${status} to ${what}${detail}`);
  }
  return new Refused(`Karakeep answered ${status} to ${what}${detail}`);
}

/**
 * One file as a multipart form, streamed with its length said up front. A
 * length is not optional: Karakeep refuses an oversized body by its
 * `Content-Length` before reading it, and fails outright on a chunked one.
 */
function multipart(file: Upload): {
  readonly body: AsyncIterable<Uint8Array>;
  readonly headers: Readonly<Record<string, string>>;
} {
  const boundary = `notemap-${crypto.randomUUID()}`;
  const encoder = new TextEncoder();
  const head = encoder.encode(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${quoted(file.filename)}"\r\n` +
      `Content-Type: ${file.mime}\r\n\r\n`,
  );
  const tail = encoder.encode(`\r\n--${boundary}--\r\n`);

  return {
    body: (async function* () {
      yield head;
      yield* file.bytes;
      yield tail;
    })(),
    headers: {
      "content-type": `multipart/form-data; boundary=${boundary}`,
      "content-length": String(head.byteLength + file.length + tail.byteLength),
    },
  };
}

/** A filename inside a quoted header parameter, escaped as a browser's form does. */
function quoted(filename: string): string {
  return filename
    .replaceAll('"', "%22")
    .replaceAll("\r", "%0D")
    .replaceAll("\n", "%0A");
}

/** Why a 404 most often happens, by what was asked. */
function hint(what: string): string {
  if (what.includes("/bookmarks/check-url")) {
    return " — a Karakeep too old to look a link up";
  }
  if (what.includes("/lists/")) return " — most often a list that was deleted";
  return "";
}

/**
 * Karakeep's own words where it gave any. Most refusals are a plain-text
 * message, a validation failure is JSON, and an upload says `error`.
 */
async function said(response: Response): Promise<string> {
  let text: string;
  try {
    text = (await response.text()).trim();
  } catch {
    return "";
  }
  if (text === "") return "";

  let words = text;
  try {
    words = messageIn(JSON.parse(text)) ?? text;
  } catch {
    // Plain text, which is the message itself.
  }

  return `: ${words.slice(0, SAID_LIMIT)}`;
}

/**
 * What a JSON refusal says: its `message`, or its `error`, which a validation
 * failure makes an object whose `message` is the issues as JSON in turn.
 */
function messageIn(body: unknown): string | undefined {
  const error = at(body, "error");
  const message =
    at(body, "message") ??
    (typeof error === "string" ? error : at(error, "message"));
  if (typeof message !== "string") return undefined;

  let issues: unknown;
  try {
    issues = JSON.parse(message);
  } catch {
    return message;
  }
  if (!Array.isArray(issues)) return message;

  const said = issues.flatMap((issue) => {
    const what = at(issue, "message");
    const path = at(issue, "path");
    if (typeof what !== "string") return [];
    return [
      Array.isArray(path) && path.length > 0
        ? `${path.join(".")}: ${what}`
        : what,
    ];
  });
  return said.length === 0 ? message : said.join("; ");
}

function listOf(body: unknown): KarakeepList | undefined {
  const id = at(body, "id");
  const name = at(body, "name");
  if (typeof id !== "string" || typeof name !== "string") return undefined;

  const parentId = at(body, "parentId");
  const userRole = at(body, "userRole");
  return {
    id,
    name,
    parentId: typeof parentId === "string" ? parentId : null,
    type: at(body, "type") === "smart" ? "smart" : "manual",
    userRole: typeof userRole === "string" ? userRole : "owner",
  };
}

function at(value: unknown, key: string): unknown {
  return value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function why(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
