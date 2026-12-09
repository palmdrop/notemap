# Karakeep REST API — what the destination uses

Read from the source of [karakeep-app/karakeep](https://github.com/karakeep-app/karakeep) on `main`
on 2026-12-09, latest release v0.36.0 (2026-12-06). REST routes are Hono, in `packages/api/routes/`,
and most call a tRPC procedure in `packages/trpc/routers/`. The OpenAPI spec is
`packages/open-api/karakeep-openapi-spec.json`. `docs.karakeep.app/api/` was a 404 on the day.

Nothing here has been checked against a running instance.

## Address and authentication

- Base: `<server>/api/v1`. Self-hosted, so there is no default server.
- `Authorization: Bearer <key>`. Keys are minted in the web UI under *Settings → API Keys*.
- **Scopes** (`packages/shared/types/apiKeys.ts`, since commit #2731 on 2026-04-24): `fullaccess`, or
  `<resource>:read` / `<resource>:readwrite`. A tRPC query needs `read`, a mutation `readwrite`, and
  `readwrite` implies `read`. A missing scope is `403` "API key is missing required scope: …". Keys
  minted before scopes existed are `fullaccess` (the migration's column default).

| Request | Scope |
|---|---|
| `GET /users/me` | `users:read` |
| `GET /bookmarks/check-url`, `GET /bookmarks/{id}` | `bookmarks:read` |
| `POST /bookmarks`, `PATCH /bookmarks/{id}`, `POST /bookmarks/{id}/tags` | `bookmarks:readwrite` |
| `GET /lists`, `GET /lists/{id}`, `GET /bookmarks/{id}/lists` | `lists:read` |
| `PUT /lists/{listId}/bookmarks/{bookmarkId}` | `lists:readwrite` |
| `POST /assets` | `assets:readwrite` |

## Finding a link already kept

`GET /bookmarks/check-url?url=<url>` → `200 {"bookmarkId": string | null}`.

Both sides are normalised before comparing: the fragment is dropped, and a trailing `/` is dropped
from any path other than `/`. Otherwise exact and case-sensitive, and only the caller's own
bookmarks. A `url` that `new URL` cannot parse throws, unguarded, so it is likely a `500`.

`GET /bookmarks/search?q=url:…` also exists but is a case-insensitive substring match and needs a
search backend configured. Not used.

## Creating a bookmark

`POST /bookmarks`, discriminated on `type`:

- common: `title` (≤1000, nullish), `note` (≤50 000), `summary`, `archived`, `favourited`,
  `createdAt`, `crawlPriority` (`low` | `normal`), `source` (`api`, `web`, `cli`, `mobile`,
  `extension`, `singlefile`, `rss`, `import`)
- `link`: `url` (required)
- `text`: `text` (required, ≤100 000), `sourceUrl`
- `asset`: `assetType` (`image` | `pdf`), `assetId` (required), `fileName`, `sourceUrl`

`201` with the bookmark when new. **`200` with the existing bookmark when a link with the same raw
`url` is already the user's** — an exact match on `bookmarkLinks.url`, unnormalised, unlike
`check-url`. That path **resaves** the bookmark:

```ts
const resaved = {
  createdAt: input.createdAt ?? now,
  archived: input.archived ?? false,
  ...(input.title !== undefined ? { title: input.title } : {}),
  ...(input.favourited !== undefined ? { favourited: input.favourited } : {}),
  ...(input.note !== undefined ? { note: input.note } : {}),
  ...(input.summary !== undefined ? { summary: input.summary } : {}),
};
```

So a bare resave unarchives it and moves it to the top, and a `note` sent replaces the one there.
No re-crawl. `source: "rss" | "import"` returns it unchanged instead. Text and asset bookmarks
never deduplicate.

## The bookmark

`id`, `createdAt`, `modifiedAt`, `title?`, `archived`, `favourited`, `note?` (nullish string),
`summary?`, `source?`, `userId`, `tags: [{id, name, attachedBy}]`, `content` (discriminated on
`type`: `link` | `text` | `asset` | `unknown`), `assets`.

`GET /bookmarks/{id}` → `200` bookmark, or `404`.

## Changing one

`PATCH /bookmarks/{id}` takes, all optional: `archived`, `favourited`, `summary`, `note` (string,
≤50 000, **not nullable** — `""` clears it), `title`, `createdAt`, `url`, link metadata, `text`.
`200` with the whole bookmark. `400` for a field the bookmark's type does not have.

## Tags

`POST /bookmarks/{id}/tags` with `{"tags": [{"tagName": "…", "attachedBy": "human"}]}` →
`200 {"attached": [tagId…]}`. Missing tags are created (names normalised), and attaching one
already attached does nothing: both inserts are `onConflictDoNothing`.

## Lists

`GET /lists` → `{"lists": [List…]}`, unpaginated, the user's own and those shared with them.

`List`: `id`, `name`, `description?`, `icon`, `parentId` (null at the top, and null for a list owned
by somebody else), `type` (`manual` | `smart`), `query?`, `public`, `hasCollaborators`, `userRole`
(`owner` | `editor` | `viewer` | `public`).

`GET /lists/{id}` → `200` List, or `404`.

`PUT /lists/{listId}/bookmarks/{bookmarkId}` → `204`, **also when it is already there** (the unique
constraint error is caught). `404` for a list that is missing or not visible, `403` for a viewer,
`400` "Smart lists cannot be added to". An editor may add only their own bookmarks.

`GET /bookmarks/{id}/lists` → `{"lists": [List…]}`.

## Assets

`POST /assets`, multipart, field `file` → `200 {assetId, contentType, size, fileName}`. The type is
sniffed from the bytes. A bookmark may be made from `image/gif`, `image/jpeg`, `image/png`,
`image/webp` and `application/pdf` (`SUPPORTED_BOOKMARK_ASSET_TYPES`). Over `MAX_ASSET_SIZE_MB`,
default 50, is `413 {"error": "Asset is too big"}`; an unsupported type `400`; a storage quota `403`.

## Errors and limits

- `401` "Unauthorized", `403`, `404`, `400` for validation, `429` "Rate limit exceeded. Try again in
  N seconds."
- tRPC errors become Hono `HTTPException`s, whose body is the message as plain text. Validation
  failures are `@hono/zod-validator`'s JSON. Read a body as text, and take a `message` or `error` out
  of it where it parses.
- Rate limiting is off unless `RATE_LIMITING_ENABLED`. When on, creates are 30 per 60 s per user.
- No idempotency key anywhere.

## The web UI

A bookmark is `<server>/dashboard/preview/<id>`.
