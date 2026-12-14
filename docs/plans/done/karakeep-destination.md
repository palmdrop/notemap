# A Karakeep destination

**Date**: 2026-12-09
**Status**: Done
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/shell.md`
**Closed**: 2026-12-09

---

## Goal

> An item can be routed to a self-hosted Karakeep and arrives as a bookmark. A capture that opens
> with a URL becomes a link bookmark carrying the rest of its words as the note. Any other capture
> becomes a text bookmark. *(Widened by Phase 5: a bookmark per link line and per image or PDF.)* Its tags become Karakeep tags, the list it goes into is optional and can
> be browsed from the composer, and the routing record carries a followable link to the bookmark.

The are.na kind is the model throughout: a destination **is the account**, the place is an
argument, `describe` and `preview` reach nothing, and `candidates`/`naming`/`locate`/`probe` are
answered from the API. This plan only spells out where Karakeep differs.

The API facts were read from Karakeep's source on `main`, at v0.36.0 (2026-12-06). None has been
checked against a running instance yet; Phase 4 does that.

---

## Where Karakeep differs from are.na

The facts are in [`docs/research/karakeep-api.md`](../../research/karakeep-api.md). Those that shape this
kind:

- **A link already kept is found before anything is written.** `GET /bookmarks/check-url?url=`
  answers the bookmark's ID or `null`, matching after normalising (fragment dropped, trailing `/`
  dropped). Creating a link Karakeep already keeps would *mutate* it — `createdAt` reset to now,
  `archived` reset to false, and any `note` or `title` sent overwritten — so the create is only made
  when the lookup finds nothing.
- **Tags exist**, created by name on attach and idempotent.
- **There is no metadata field.** Provenance has nowhere to go but the note.
- **Lists are nested** (`parentId`), `manual` or `smart`, and carry the caller's `userRole`. `GET
  /lists` answers every one, shared ones included, unpaginated. IDs are opaque and stable, so a
  value is already the lasting name and no `durable` is needed.
- **A delivery is several requests**: lookup, create or patch, list, tags. Joining a list and
  attaching tags are both idempotent.
- **Self-hosted.** `baseUrl` is required; the permalink is `<base>/dashboard/preview/<id>`.
- **API keys have scopes.** This kind needs `bookmarks:readwrite`, `lists:readwrite` and
  `users:read`, and `assets:readwrite` for attachments. Keys made before scopes existed are
  `fullaccess`.
- **Assets** are GIF, JPEG, PNG, WebP and PDF, uploaded multipart to `POST /assets`, then a bookmark
  of `type: "asset"`. 50 MB by default.

---

## Settled

2026-12-09, with the developer.

1. **Shape.** A destination is the account. `list` is an **optional** argument, askable and
   offered-only: nothing here makes a list.
2. **Nothing already in Karakeep is lost.** A link capture is looked up first.
   - **Found**: the words are **appended** to the bookmark's note after a `---` line, by `PATCH`, and
     skipped where the note already holds them, which makes a retry safe. Nothing else on the
     bookmark is touched. The gap between reading the note and patching it is accepted.
   - **Not found**: created with the words as its note in the one request.
   - Recorded in [ADR 79](../../adr/0079-a-link-already-kept-is-appended-to-never-resaved.md).
3. **Capture time is not sent as `createdAt`.** A link processed today belongs at the top.
4. **Tags** are carried as Karakeep tags, `attachedBy: "human"`, trigger tags excluded.
5. **Provenance** is dropped. The output's note does not say so on every delivery, as a markdown
   note written without frontmatter does not.
6. **A follow-up write refused after the bookmark landed** (list, tags) is `delivered` with a note
   naming what did not go. `unreachable` stays `unreachable`: a link retry finds its own bookmark; a
   text bookmark may duplicate, ADR 41's window, said in the README.
7. **No title is sent.** Karakeep crawls the page.
8. **The URL judgement is shared**: arena's `leadingUrl` moves to `@notemap/output-markdown`.

---

## Tasks

### Phase 1: facts and decisions

Depends on nothing.

- [x] Create the worktree `../notemap-karakeep` on `agent/karakeep-destination`. _(2026-12-09)_
- [x] `docs/research/karakeep-api.md`: the endpoints this kind uses, with request and response
      shapes, the resave behaviour verbatim from the source, scopes, and errors.
- [x] Settle the design with the developer. _(2026-12-09)_
- [x] ADR 79 for decision 2. _(2026-12-09)_
- [x] Commit.

**Verify**: the research doc answers every request the adapter makes, from source.

### Phase 2: one URL judgement

Depends on Phase 1, decision 8.

- [x] Move `leadingUrl` and its tests out of `destination-arena/src/blocks.ts`, and have arena
      import it.
- [x] Typecheck, tests, lint. Run `pnpm --filter @notemap/destination-arena mutation` to confirm
      the boundary cases are still killed where they now live.
- [x] Commit.

**Verify**: arena's suite is unchanged and green, and `blocks.ts` no longer defines the judgement.

### Phase 3: the adapter, links and text

Depends on Phases 1 and 2. This is a new package, `packages/adapters/destination-karakeep`, of kind
`karakeep`, laid out as `destination-arena` is.

- [x] `KARAKEEP_ACCOUNT` schema: `baseUrl` is required and http(s) only, and it is the server root,
      with `/api/v1` appended by the adapter. Credential reader beside it.
- [x] Settings: `account`, and nothing else.
- [x] Capability `create`, `accepts` derived from the renderers, with an optional `list` argument
      that is askable and offered-only.
- [x] Renderer: a leading URL gives a link bookmark, with the rest as the words. Anything else gives
      a text bookmark of the whole text. Attachments are refused here, saying Phase 5 has not
      landed. Never `rejected` silently.
- [x] `deliver`: for a link, look up, then create or append per decision 2; for text, create. Then
      the list, then the tags, follow-up failures per decision 6. `pointer` is the bookmark ID and
      `url` is `<base>/dashboard/preview/<id>`. The output is what the delivery wrote — the bookmark's
      URL and the words, as a person reads them back — and its note confesses what was dropped
      (provenance, artifacts) and that it was added to a link already kept.
- [x] `preview`: converts without I/O. It cannot know whether a link is already kept, so it shows
      what a new one would read as.
- [x] `candidates`: one `GET /lists`. Drop smart lists and those where `userRole` is `viewer` or
      `public`. Each label is the path through its parents, such as `Reading / Papers`, and each
      value is the ID. The list is flat, with no `scope`, since one response already holds the tree.
      `truncated` is false.
- [x] `naming`: from `GET /lists`, for the same path label a browse gives.
- [x] `probe`: `GET /users/me`, plus `GET /lists` so that a key missing the lists scope fails the
      check rather than the first delivery.
- [x] `locate`: `GET /bookmarks/{id}`, a `404` being `absent`. Where a list was named, being in it
      (`GET /bookmarks/{id}/lists`) is what counts.
- [x] Error mapping on arena's model: `401` is `unreachable` to a delivery and `rejected` to a
      probe; `400`, `403` and `404` are `rejected`; `408`, `429` and `5xx` are `unreachable`; a
      `3xx` is never followed with the key attached. A `403` names the likely missing scope or the
      quota.
- [x] A fake Karakeep in `src/testing/`, on `arena-server.ts`'s model. It resaves on an existing URL
      as the real one does, so a test proves the adapter never triggers it.
- [x] README: what a destination is, what a capture becomes, what happens to a link already kept,
      what it will not do, and the refused-or-unreachable table.
- [x] Typecheck, tests, lint, and `pnpm --filter @notemap/destination-karakeep mutation`.
- [x] Commit.

**Verify**: the package's suite covers the URL boundary, the `201` and `200` paths, a refused list
`PUT` after a create, tags excluding trigger tags, the candidate filtering and path labels, and the
`401` asymmetry. Every survivor has been read.

### Phase 4: wired in, end to end

Depends on Phase 3. Links can ship from here.

- [x] Register the kind and `KARAKEEP_ACCOUNT` in `apps/daemon/src/ports.ts`.
- [x] `apps/daemon/config.example.toml`: a `karakeep` account block that names the scopes a key
      needs.
- [x] UI: `kindIcon` and `KIND_NAMES` in `apps/ui/src/lib/looks.ts`, and the withdraw wording in
      `apps/ui/src/lib/presence.ts`, which today says "the file" for anything not arena and should
      say "the bookmark".
- [x] Stage: a fake Karakeep under `tests/stage/src/karakeep/`, plus compose, Caddy, ports and the
      `.claude/stage` config and README. A seeded destination and template in the stage fixtures.
- [x] Full stack: a harness upstream and one test that routes a link capture into a list and reads
      the record back.
- [x] Specs: in `core.md`, the kinds that ship and the no-duplicate promise this kind makes for
      links but not for text. In `http-v1.md`, `GET /v1/destination-kinds` answering `karakeep`. In
      `shell.md`, the withdraw wording.
- [x] Typecheck, tests, lint, `pnpm test:stack`.
- [x] Commit.

**Verify**: the developer routes a link from the staged shell into a list on the fake and sees it
through `_inspect`; then routes once against their real instance. Staging this branch needs
`agent stage agent/karakeep-destination --definition-from agent/karakeep-destination`, the stage
definition being read from `main` otherwise.

### Phase 5: attachments, and several links

Depends on Phase 4. Settled 2026-12-09 with the developer, recorded in
[ADR 80](../../adr/0080-a-capture-becomes-a-bookmark-per-link-and-per-file.md): every line that is one
URL is a link bookmark, every image and PDF a file bookmark, and the words go where they most likely
belong.

- [x] `linkLines` in `@notemap/output-markdown`, beside `leadingLink`.
- [x] A bookmark per link line and per image or PDF, links first; words under a link are its note,
      words above the first link the first link's, and with no link the first file's or a text
      bookmark. A file Karakeep cannot hold is left out and named.
- [x] Files upload to `POST /assets` and become `type: "asset"` bookmarks.
- [x] Declare `place-assets` with `x-notemap-carries: "assets"`.
- [x] One delivery, several bookmarks: the first is the pointer and the `url`, every one is in
      `pointers`, and a later one refused is `delivered` with a note.
- [x] `locate` counts every bookmark the record names.
- [x] A 404's hint says what it most likely means for the request that met it.
- [x] Specs and README; typecheck, tests, lint, `pnpm test:stack`.
- [x] Checked against Karakeep v0.36.0 in podman, Phases 1–5.
- [x] Commit.

**Verify**: a capture with two link lines, a PNG, a PDF and a `.zip` delivers four bookmarks in the
list, each tagged, and a note naming the `.zip` — against the fake and against a real Karakeep.

### Review fixes

From [the review](../../reviews/done/karakeep-destination-2026-12-09.md), 2026-12-09. The Phase 5 live check
used only the one URL shape the lookup reads correctly, which is how #1 got through it.

- [x] #1, #5: send links in a form `check-url` can always find; amend ADR 79, the research notes,
      `core.md` and the README.
- [x] #2: "already holds these words" compares whole blocks between rules.
- [x] #3: the fake's `check-url` is a prefix range like the real one, and its upload sniffs, caps,
      and fails a chunked body.
- [x] #4: uploads are streamed with their length said.
- [x] #6: a file's bookmark type is what Karakeep sniffed.
- [x] #7, #8, #11: one bookmark per link, CRLF, `<url>` and `[text](url)` lines, trailing
      punctuation, `://` required; amend ADR 80.
- [x] #9: validation refusals name their issues.
- [x] #10: a refused bookmark does not stop the rest, and each is named.
- [x] #12: tests beside `api.ts`, `candidates.ts`, `locate.ts` and `url.ts`.
- [x] Every finding re-checked against Karakeep v0.36.0 in podman, the reviewer's URL shapes included.
- [x] Commit.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The fake is a fake, built from reading Karakeep's source. Whether the real server agrees is what the
hand checks in Phases 4 and 5 are for: what `check-url` matches, what a resave would have mutated,
what a repeated list `PUT` answers, and what a scoped key is refused.

---

## Notes

Out of scope: Karakeep as a **source** (a relay reading bookmarks into the pool). It would be
`apps/relay-karakeep`, beside `relay-arena`, if wanted.

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any
sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was
added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Then
add a `Shipped:` entry to every spec listed above**, dated, describing at a high level what landed
and linking back to this plan. No implementation details, no granular tasks. A plan marked Done
whose spec has no matching `Shipped:` entry is an error the `review` skill will flag.
