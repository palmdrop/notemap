import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * A Karakeep standing in for the real one, in this process and in memory.
 *
 * A **fake**, built from reading Karakeep's source, implementing the routes
 * this adapter uses and no more. It resaves a link posted twice exactly as the
 * real one does — date reset, unarchived, note replaced — so a test can show the
 * adapter never lets that happen. Whether the real server agrees is what a hand
 * check against a running one is for.
 */
export type KarakeepServer = {
  /** The account's address, in place of a real Karakeep's. */
  readonly url: string;
  readonly key: string;
  /** Every bookmark held, in the order they were made. */
  bookmarks(): readonly HeldBookmarkRow[];
  /** Every file uploaded, by asset id, whether or not a bookmark was made of it. */
  uploads(): Readonly<Record<string, UploadedRow>>;
  /** What arrived, in order, as `METHOD /path`, without `/api/v1`. */
  requests(): readonly string[];
  /** The lists the account holds, replacing whatever it held. */
  holds(lists: readonly ListRow[]): void;
  /** A bookmark already kept, as a person left it. Answers its id. */
  keeps(bookmark: Partial<HeldBookmarkRow> & { readonly url?: string }): string;
  /** Answer the next request to that method and path with this status, once, doing nothing. */
  answerOnce(route: string, status: number, body?: unknown): void;
  /** Do what the next request to that method and path asks, then answer `502` as if the answer was lost. */
  losesAnswerOnce(route: string): void;
  /** Deletes a bookmark outright. */
  remove(id: string): void;
  close(): Promise<void>;
};

export type HeldBookmarkRow = {
  readonly id: string;
  readonly type: "link" | "text" | "asset";
  readonly url?: string;
  readonly text?: string;
  /** For a file bookmark: what it was made from, as uploaded. */
  readonly asset?: UploadedRow & { readonly assetType: string };
  note: string | null;
  archived: boolean;
  createdAt: string;
  readonly tags: string[];
  readonly lists: string[];
};

export type UploadedRow = {
  readonly fileName: string;
  readonly contentType: string;
  readonly content: string;
};

export type ListRow = {
  readonly id: string;
  readonly name: string;
  readonly parentId?: string;
  readonly type?: "manual" | "smart";
  readonly userRole?: "owner" | "editor" | "viewer" | "public";
};

export type KarakeepServerOptions = {
  readonly port?: number;
  readonly host?: string;
  readonly key?: string;
  /** The largest upload body taken, as `MAX_ASSET_SIZE_MB` sets it. Absent is 50 MiB and 1 MiB over. */
  readonly maxUploadBytes?: number;
};

const DEFAULT_MAX_UPLOAD = 51 * 1024 * 1024;

/** A validation failure, shaped as `@hono/zod-validator` answers one. */
const ZOD = {
  success: false,
  error: {
    name: "ZodError",
    message: JSON.stringify([
      { code: "invalid_type", path: ["type"], message: "Required" },
    ]),
  },
};

/** What Karakeep sniffs, by the bytes each kind begins with. */
const SIGNATURES: readonly (readonly [string, readonly number[]])[] = [
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/gif", [0x47, 0x49, 0x46, 0x38]],
  ["application/pdf", [0x25, 0x50, 0x44, 0x46]],
];

/** Karakeep takes an MP4 upload, which it makes no bookmark of: `ftyp` four bytes in. */
const MP4 = [0x66, 0x74, 0x79, 0x70];

function sniffed(bytes: Uint8Array): string | undefined {
  if (MP4.every((byte, at) => bytes[at + 4] === byte)) return "video/mp4";
  return SIGNATURES.find(([, magic]) =>
    magic.every((byte, at) => bytes[at] === byte),
  )?.[0];
}

const API = "/api/v1";

export async function startKarakeepServer(
  options: KarakeepServerOptions = {},
): Promise<KarakeepServer> {
  const key = options.key ?? "a-karakeep-key";
  const expected = `Bearer ${key}`;

  let lists: readonly ListRow[] = [];
  const held: HeldBookmarkRow[] = [];
  const seen: string[] = [];
  const answers = new Map<string, { status: number; body: unknown }>();
  const losing = new Set<string>();
  const uploads = new Map<string, UploadedRow>();
  let uploadsMinted = 0;
  let minted = 0;
  let clock = Date.parse("2026-01-01T00:00:00.000Z");

  const now = () => new Date((clock += 1000)).toISOString();
  const mint = () => `bookmark-${String((minted += 1))}`;
  const find = (id: string) => held.find((each) => each.id === id);
  const listRow = (id: string) => lists.find((each) => each.id === id);

  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");

    if (request.method === "GET" && url.pathname === "/_inspect") {
      return send(response, 200, {
        bookmarks: held.map(({ asset, ...rest }) =>
          asset === undefined
            ? rest
            : {
                ...rest,
                asset: {
                  fileName: asset.fileName,
                  bytes: asset.content.length,
                },
              },
        ),
        lists,
      });
    }

    if (!url.pathname.startsWith(API)) return send(response, 404, "Not Found");
    const path = url.pathname.slice(API.length);
    const route = `${request.method ?? "GET"} ${path}`;
    seen.push(route);

    const answered = answers.get(route);
    if (answered !== undefined) {
      answers.delete(route);
      return send(response, answered.status, answered.body ?? "");
    }

    if (request.headers.authorization !== expected) {
      return send(response, 401, "Unauthorized");
    }

    // The answer this route would have given, replaced by a lost one.
    const answer = (status: number, body?: unknown) => {
      if (losing.delete(route)) return send(response, 502, "Bad Gateway");
      return send(response, status, body);
    };

    const parts = path.split("/").filter((part) => part !== "");

    void read(request).then(async (bytes) => {
      if (route === "POST /assets") {
        // As Karakeep v0.36 does: a body with no length fails inside its body
        // limit, and one whose length is over the cap is refused by it.
        if (request.headers["content-length"] === undefined) {
          return answer(500, "Internal Server Error");
        }
        if (
          Number(request.headers["content-length"]) >
          (options.maxUploadBytes ?? DEFAULT_MAX_UPLOAD)
        ) {
          return answer(413, { error: "Asset is too big" });
        }

        const form = await new Request("http://fake/", {
          method: "POST",
          headers: { "content-type": request.headers["content-type"] ?? "" },
          body: new Uint8Array(bytes),
        }).formData();
        const file = form.get("file");
        if (!(file instanceof Blob)) return answer(400, { error: "no file" });
        const content = new Uint8Array(await file.arrayBuffer());
        // The type is read from the bytes, never from what the form claimed.
        const contentType = sniffed(content);
        if (contentType === undefined) {
          return answer(400, { error: "Unsupported asset type" });
        }
        const id = `asset-${String((uploadsMinted += 1))}`;
        const row: UploadedRow = {
          fileName: file instanceof File ? file.name : "",
          contentType,
          content: new TextDecoder().decode(content),
        };
        uploads.set(id, row);
        return answer(200, {
          assetId: id,
          contentType: row.contentType,
          size: file.size,
          fileName: row.fileName,
        });
      }

      const raw = bytes.toString("utf8");
      // As Karakeep's validator does: a body it is not told is JSON is none.
      if (
        raw !== "" &&
        request.headers["content-type"] !== "application/json"
      ) {
        return answer(400, ZOD);
      }
      const body =
        raw === "" ? {} : (JSON.parse(raw) as Record<string, unknown>);

      if (route === "GET /users/me") {
        return answer(200, { id: "user-1", name: "me", localUser: true });
      }

      if (route === "GET /lists") {
        return answer(200, { lists: lists.map(listOut) });
      }

      if (route === "GET /bookmarks/check-url") {
        // As Karakeep's own does: only stored URLs that begin with the
        // normalised form are looked at, compared exactly as they were stored.
        const wanted = normalised(url.searchParams.get("url") ?? "");
        const match = held.find(
          (each) =>
            each.url !== undefined &&
            each.url.startsWith(wanted) &&
            normalised(each.url) === wanted,
        );
        return answer(200, { bookmarkId: match?.id ?? null });
      }

      if (route === "POST /bookmarks") {
        if (body["type"] === "link") {
          const target = String(body["url"]);
          const existing = held.find((each) => each.url === target);
          if (existing !== undefined) {
            // The resave, as Karakeep makes it.
            existing.createdAt = now();
            existing.archived = false;
            if (typeof body["note"] === "string") existing.note = body["note"];
            return answer(200, {
              ...bookmarkOut(existing),
              alreadyExists: true,
            });
          }
          const made: HeldBookmarkRow = {
            id: mint(),
            type: "link",
            url: target,
            note: typeof body["note"] === "string" ? body["note"] : null,
            archived: false,
            createdAt: now(),
            tags: [],
            lists: [],
          };
          held.push(made);
          return answer(201, bookmarkOut(made));
        }
        if (body["type"] === "asset") {
          const uploaded = uploads.get(String(body["assetId"]));
          if (uploaded === undefined) return answer(404, "Asset not found");
          const made: HeldBookmarkRow = {
            id: mint(),
            type: "asset",
            asset: { ...uploaded, assetType: String(body["assetType"]) },
            note: typeof body["note"] === "string" ? body["note"] : null,
            archived: false,
            createdAt: now(),
            tags: [],
            lists: [],
          };
          held.push(made);
          return answer(201, bookmarkOut(made));
        }
        if (body["type"] === "text" && typeof body["text"] === "string") {
          const made: HeldBookmarkRow = {
            id: mint(),
            type: "text",
            text: body["text"],
            note: null,
            archived: false,
            createdAt: now(),
            tags: [],
            lists: [],
          };
          held.push(made);
          return answer(201, bookmarkOut(made));
        }
        return answer(400, ZOD);
      }

      if (parts[0] === "bookmarks" && parts[1] !== undefined) {
        const bookmark = find(parts[1]);
        if (bookmark === undefined) return answer(404, "Bookmark not found");

        if (parts.length === 2 && request.method === "GET") {
          return answer(200, bookmarkOut(bookmark));
        }
        if (parts.length === 2 && request.method === "PATCH") {
          if (typeof body["note"] === "string") bookmark.note = body["note"];
          return answer(200, bookmarkOut(bookmark));
        }
        if (parts[2] === "tags" && request.method === "POST") {
          const names = (body["tags"] as { tagName: string }[]).map(
            (each) => each.tagName,
          );
          for (const name of names) {
            if (!bookmark.tags.includes(name)) bookmark.tags.push(name);
          }
          return answer(200, { attached: names });
        }
        if (parts[2] === "lists" && request.method === "GET") {
          return answer(200, {
            lists: bookmark.lists.flatMap((id) => {
              const row = listRow(id);
              return row === undefined ? [] : [listOut(row)];
            }),
          });
        }
      }

      if (parts[0] === "lists" && parts[1] !== undefined) {
        const list = listRow(parts[1]);
        if (list === undefined) return answer(404, "List not found");

        if (parts.length === 2 && request.method === "GET") {
          return answer(200, listOut(list));
        }
        if (parts[2] === "bookmarks" && parts[3] !== undefined) {
          if (list.userRole === "viewer" || list.userRole === "public") {
            return answer(403, "User is not allowed to edit this list");
          }
          if (list.type === "smart") {
            return answer(400, "Smart lists cannot be added to");
          }
          const bookmark = find(parts[3]);
          if (bookmark === undefined) return answer(404, "Bookmark not found");
          if (!bookmark.lists.includes(list.id)) bookmark.lists.push(list.id);
          return answer(204);
        }
      }

      return answer(404, "Not Found");
    });
  });

  await new Promise<void>((done) =>
    server.listen(options.port ?? 0, options.host ?? "127.0.0.1", done),
  );
  const address = server.address() as AddressInfo;

  return {
    url: `http://${address.address}:${String(address.port)}`,
    key,
    bookmarks: () => held,
    requests: () => [...seen],
    uploads: () => Object.fromEntries(uploads),
    holds: (rows) => {
      lists = rows;
    },
    keeps: (bookmark) => {
      const row: HeldBookmarkRow = {
        id: bookmark.id ?? mint(),
        type: bookmark.type ?? (bookmark.url === undefined ? "text" : "link"),
        ...(bookmark.url === undefined ? {} : { url: bookmark.url }),
        ...(bookmark.text === undefined ? {} : { text: bookmark.text }),
        note: bookmark.note ?? null,
        archived: bookmark.archived ?? false,
        createdAt: bookmark.createdAt ?? "2025-06-01T00:00:00.000Z",
        tags: [...(bookmark.tags ?? [])],
        lists: [...(bookmark.lists ?? [])],
      };
      held.push(row);
      return row.id;
    },
    answerOnce: (route, status, body) => {
      answers.set(route, { status, body });
    },
    losesAnswerOnce: (route) => {
      losing.add(route);
    },
    remove: (id) => {
      const at = held.findIndex((each) => each.id === id);
      if (at >= 0) held.splice(at, 1);
    },
    close: () =>
      new Promise<void>((done, failed) => {
        server.close((error) => (error ? failed(error) : done()));
        server.closeAllConnections();
      }),
  };
}

/** As `check-url` compares: no fragment, and no trailing `/` but the root's. */
function normalised(raw: string): string {
  try {
    const url = new URL(raw);
    url.hash = "";
    if (url.pathname !== "/" && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }
    return url.toString();
  } catch {
    return raw;
  }
}

function bookmarkOut(row: HeldBookmarkRow): Record<string, unknown> {
  return {
    id: row.id,
    createdAt: row.createdAt,
    archived: row.archived,
    favourited: false,
    note: row.note,
    tags: row.tags.map((name) => ({ id: name, name, attachedBy: "human" })),
    content:
      row.type === "link"
        ? { type: "link", url: row.url }
        : row.type === "asset"
          ? {
              type: "asset",
              assetType: row.asset?.assetType,
              fileName: row.asset?.fileName,
            }
          : { type: "text", text: row.text },
  };
}

function listOut(row: ListRow): Record<string, unknown> {
  return {
    id: row.id,
    name: row.name,
    icon: "📚",
    parentId: row.parentId ?? null,
    type: row.type ?? "manual",
    public: false,
    hasCollaborators: false,
    userRole: row.userRole ?? "owner",
  };
}

function read(request: IncomingMessage): Promise<Buffer> {
  return new Promise((done) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => done(Buffer.concat(chunks)));
  });
}

function send(
  response: import("node:http").ServerResponse,
  status: number,
  body?: unknown,
): void {
  if (status === 204 || body === undefined) {
    response.writeHead(status).end();
    return;
  }
  if (typeof body === "string") {
    response.writeHead(status, { "content-type": "text/plain" }).end(body);
    return;
  }
  response
    .writeHead(status, { "content-type": "application/json" })
    .end(JSON.stringify(body));
}
