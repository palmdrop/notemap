# Review: the Karakeep destination

**Date**: 2026-12-09
**Status**: Resolved 2026-12-09 — every finding fixed; see the plan's *Review fixes*. #11 settled: `<url>` and `[text](url)` lines are links, the text leading their words.
**Scope**: `main...agent/karakeep-destination` (5 commits): `packages/adapters/destination-karakeep/`,
`packages/output-markdown/src/link.ts`, `apps/daemon/src/ports.ts`, `apps/ui/src/lib/{looks,presence}.ts`,
`.claude/stage/*`, `tests/stage/src/karakeep/`, `tests/full-stack/src/karakeep.test.ts`, `docs/specs/*`,
ADRs 79 and 80, `docs/research/karakeep-api.md`
**Plan**: `docs/plans/done/karakeep-destination.md`
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/shell.md`

---

## Overall

The shape follows the are.na kind closely and most of it holds up against a real Karakeep v0.36.0:
the list, tag and later-bookmark refusals come back `delivered` with a note, the `401` asymmetry
works, scope refusals name the missing scope, a `413` is `rejected`, and the append path leaves an
archived bookmark's date and archive flag alone. Typecheck, lint, the package suites, daemon and UI
suites and `compose.test.ts` are green. All three specs have a dated `Shipped:` entry.

**Requirement 1 does not hold.** `check-url` is not the normalised lookup the research doc
describes. It is a prefix range query over the raw stored URL, so it misses a bookmark whose stored
URL is not in WHATWG-serialised form, and any URL with a trailing `/` on the path followed by a query.
That includes a bare origin like `https://example.com`. When it misses, the adapter POSTs. Karakeep's
dedupe is an exact match on the raw string, so the POST **resaves** the person's bookmark: the note
is replaced, the bookmark is unarchived, and `createdAt` is reset. The delivery reports `delivered`
with no note. This was reproduced live for 4 of 5 URL shapes, and for notemap re-delivering a link it
created itself. The fake hides it because its `check-url` compares by full normalisation (#3).

On buffering: it is not necessary. A streamed multipart body with a computed `Content-Length` works
against the real server, keeps memory flat, and gets a `413` back after a few MB rather than after the
whole file. A chunked body without `Content-Length` crashes Karakeep's upload route with a `500`. See
the last section.

---

## Bugs

### 1. `check-url` misses common URL shapes, and the create that follows resaves the person's bookmark

`packages/adapters/destination-karakeep/src/destination.ts:311-322`, `packages/output-markdown/src/link.ts:70-72`

Karakeep's `checkUrl` (`packages/trpc/routers/bookmarks.ts:1233-1287` at v0.36.0) normalises the
*input* with `new URL(…).toString()`, drops the hash and a trailing `/`, and then runs
`bookmarkLinks.url >= N AND bookmarkLinks.url < N+1`. That is a prefix range over the **raw stored**
URL. Only then does it normalise each candidate. A stored URL that does not start with `N` is never
considered:

- a bare origin stored without its `/`: `https://example.com` < `https://example.com/`
- a trailing-slash path with a query: `N` = `…/x?q=1`, which is not a prefix of `…/x/?q=1`
- an upper-case host, or a unicode host or path: `N` is lower-cased, punycoded and percent-encoded,
  and the raw string is not

`bareUrl` returns the line exactly as typed (`candidate`, not `url.href`), so notemap stores these
shapes itself. `attemptToDedupLink` (`bookmarks.ts:131`) is `eq(bookmarkLinks.url, input.url)`, so
the create then hits the resave path.

```
person keeps https://site.example (note "mine", archived)
→ capture "https://site.example\n\ntheirs"
→ check-url: N = "https://site.example/", range excludes the stored row → null
→ POST /bookmarks {url: "https://site.example", note: "theirs"} → exact match → resave
→ note "theirs", archived false, createdAt now; outcome `delivered`, no note
```

Live evidence. Each bookmark was made by `POST /bookmarks` with `note: "mine"`, then `PATCH`ed to
`archived: true`, then delivered as `<url>\n\ntheirs`:

| URL shape | `check-url` with its own URL | after the delivery |
|---|---|---|
| `https://rv….example.com` | `null` | note `theirs`, archived `false` |
| `https://example.com/rv…/?a=1` | `null` | note `theirs`, archived `false` |
| `https://例え….jp/パス` | `null` | note `theirs`, archived `false`, `createdAt` +1 s |
| `https://EXAMPLE.com/Up…` | `null` | note `theirs`, archived `false` |
| `https://example.com/plain…` | found | `mine\n\n---\n\ntheirs`, archived `true` ✓ |

Notemap's own link also fails. `https://example.com/twice…/?a=1` was delivered with `first`, then a
person edited the note to `first\n\nedited by a person` and archived it. The same capture delivered
again: note back to `first`, archived `false`. A retry after a lost answer does the same, so ADR 80's
"a retry finds every link it already made" is false for these shapes too.

Fix: never send a URL to `POST /bookmarks` that `check-url` cannot find. Send `href = new URL(raw).href`
when Karakeep's own normalisation of `href` is a prefix of `href`, and otherwise that normalised form
(the trailing-slash-plus-query case). The create's exact-match dedupe can then only fire on a stored
URL that `check-url` would have returned, which leaves only the accepted race window. What remains is
a person's own non-canonical bookmark, for example `https://site.example` typed by hand. `check-url`
can never find it, and it now gets a **duplicate** rather than a resave. Say so in ADR 79, the README
and `core.md:1666`. The cost is that a unicode URL is stored punycoded and percent-encoded. Add tests
against a fake that does the range query (#3). This also stops `http:foo` from being sent raw (#11).
Worth reporting upstream as well: `check-url` cannot find a bookmark whose URL it was just given.

### 2. "Already holds these words" is a substring test, so a capture's words can silently not be delivered

`packages/adapters/destination-karakeep/src/bookmarks.ts:150`

`held.includes(words)` matches any occurrence. Live: a kept link with note `not good at all`, then a
capture of the link with `good`. Nothing is written, and the outcome is `delivered` with "its note
already held these words". Short notes such as `read later`, `todo`, a single word or a tag-like
line are the ones most likely to occur inside a longer note. ADR 79 accepts skipping words "a person
wrote there by hand", but not words that are merely part of other words.

Fix: compare whole blocks. Treat the words as held only where the note equals them, or one of the
note's `\n\n---\n\n`-separated blocks (trimmed) equals them. That is still idempotent for a retry,
since the retry's earlier write is exactly such a block.

---

## Design

### 3. The fake's `check-url` (and upload) is more forgiving than the real one, which is how #1 got through

`packages/adapters/destination-karakeep/src/testing/karakeep-server.ts:179-185, 137-158`

The fake normalises **every** stored URL and compares for equality. The real server only considers
rows inside the prefix range. The test "is found as Karakeep normalises a link"
(`destination.test.ts:193`) therefore proves something the real server does not do for these shapes.
The Phase 4/5 hand check used `https://example.com/kept-<stamp>`, the one shape that works. The fake
upload has the same problem:

- it takes the claimed `Content-Type` and never sniffs, so #6 cannot be seen
- it has no size cap, so a `413` only comes from `answerOnce`
- it accepts a chunked multipart body, which the real server answers with `500` (see the buffering
  section)

Fix: make `check-url` do the range query (`stored >= N && stored < N+1`, then normalise and compare),
and add a size cap and content sniffing to the upload (at least PNG/PDF magic bytes). Add tests for a
bare origin, trailing `/` with a query, an upper-case host and a unicode host.

### 4. Uploads are buffered whole, and the reason given for it is wrong

`packages/adapters/destination-karakeep/src/api.ts:16-21, 219-230`, `packages/adapters/destination-karakeep/README.md:75`

`upload` collects every chunk, copies them into a `Blob` and sends `FormData`. It says this is
because "a multipart body wants its parts whole", and the README repeats it. That is not true: a
streamed multipart body with `Content-Length` was accepted live (see the last section). The `Upload`
type's own docblock, "its bytes read as they are sent", contradicts the implementation. So does
`DeliveredAsset`'s promise in core (`packages/core/src/types/domain/routing.ts:33`) that "a long
recording is never buffered".

Memory is bounded by notemap's `[assets] maxUpload`, 256 MiB by default, not by Karakeep's cap. The
cap is only applied after the body has been sent. Measured peak RSS was about 2–3.5× the file per
upload: a 200 MB file reached 481 MB before Karakeep answered `413`. Recommendation and its cost are
in the last section.

### 5. The research doc, ADR 79, ADR 80 and `core.md` state a `check-url` contract the server does not keep

`docs/research/karakeep-api.md:32-33`, `docs/adr/0079-a-link-already-kept-is-appended-to-never-resaved.md:54,58`,
`docs/adr/0080-a-capture-becomes-a-bookmark-per-link-and-per-file.md:55`, `docs/specs/core.md:1666`,
`packages/adapters/destination-karakeep/README.md:58,80`

"Both sides are normalised… Otherwise exact" is wrong as described in #1. ADR 79's "A retried link
delivery cannot make a second bookmark" and the spec's "strong promise" both depend on it. After #1's
fix, the truthful promise is this: a link this kind made is always found, and a link a person stored
in a shape `check-url` cannot find is duplicated, never resaved. Correct the research doc in place. It
is a record of fact, and the fact was wrong. ADR 79 needs an amendment, since the consequence it
weighed changed, and not a silent edit.

### 6. A file's bookmark type is taken from the claimed MIME, not from what Karakeep sniffed

`packages/adapters/destination-karakeep/src/bookmarks.ts:117`, `api.ts:232-239`

`asset.mime` is the client's `Content-Type` at upload (`apps/daemon/src/routes/assets.ts:27`).
Karakeep sniffs the bytes and returns `contentType` from `POST /assets`, and the adapter discards it.
Live: PNG bytes attached as `x.pdf` / `application/pdf` became a bookmark with `assetType: "pdf"`
holding an image, which Karakeep then shows as a broken PDF. Fix: have `upload` return
`contentType`, and choose `image`/`pdf` from it. Leave the file out and name it if the sniffed type is
not one a bookmark can hold.

---

## Minor

### 7. The same link twice in one capture is two pointers to one bookmark

`destination.ts:111, 149`. Live: `url\nfirst\nurl/\nsecond` gave `pointers: [id, id]`, and `locate`
then answered `present 2 of 2`. The UI would say "2 of 2 bookmarks are still there" about one
bookmark. The note "added below the note of a bookmark already keeping this link" describes the
delivery's own bookmark as if it had been there already. The note itself (`first\n\n---\n\nsecond`) is
reasonable. Deduplicate `pointers`. Better still, merge link lines that normalise to the same URL in
`renderNote`, so one bookmark gets both blocks of words in one write. Untested either way.

### 8. CRLF captures leave `\r` in notes

`packages/output-markdown/src/link.ts:44`. `bareUrl` trims, so URL lines are found, but the words keep
`\r`. Live: `lead\r\nURL\r\nunder\r\nmore` gave the note `lead\n\nunder\r\nmore`. Split on `/\r?\n/`.
`leadingLink` (line 15) has the same split.

### 9. A validation refusal's detail is truncated raw JSON

`api.ts:336`. Karakeep's zod failures are `{"success":false,"error":{"name":"ZodError","message":"[…]"}}`.
`error` is an object, so `said` falls back to the raw text and cuts it at 200 characters. Live: a
note over 50 000 characters was `rejected` with a detail ending `…\"path\": [\n \"note`. Read
`error.message`, and where it parses as zod issues, give `path: message`.

### 10. A refused file stops the files after it, and they go unnamed

`destination.ts:105-109`. The loop `break`s, so in `[link, big.pdf (413), photo.png]` the photo is
never tried. The note says "1 of 3 bookmarks went; big.pdf did not", with nothing about the photo. This
copies arena, but here the usual refusals (`413`, unsupported type, quota) are about one file, not the
account. Either continue past a per-file refusal, or name every bookmark not attempted.

### 11. What counts as a link line

`link.ts:59-73`. Live parse:

- `<https://example.com/a>` and `[t](https://example.com/b)` alone on a line stay words
- `https://example.com/c.` becomes a link that includes the period
- `http:foo` is a link, sent raw

The first two match ADR 80's literal wording, but a person writing markdown probably means them as
links. Worth a decision with the developer. #1's `href` fix covers `http:foo`.

### 12. Tests not beside what they test

`api.ts`, `locate.ts` and `candidates.ts` have no test files of their own; everything goes through
`destination.test.ts`. Arena has `locate.test.ts`. There are no tests for the duplicate link (#7),
CRLF (#8) or the substring case (#2).

### 13. Plan checkboxes

`docs/plans/done/karakeep-destination.md:87,99`. Phase 1 and 2 "Commit" are unticked, but both landed
(`29074236`, `81742f88`). The plan also says Phases 1–5 were "Checked against Karakeep v0.36.0 in
podman", but that check missed #1 and #6.

---

## Non-issues

- **`401` is `unreachable` to a delivery and `rejected` to a probe**. Same as arena. Confirmed live.
- **A read-only key passes the check and fails its first delivery with a `403` naming
  `bookmarks:readwrite`**. Documented. A check cannot try a write without writing.
- **A key without `assets:readwrite`**: link plus PNG is `delivered` with "1 of 2 bookmarks went;
  dot.png did not: … missing required scope: assets:readwrite", and PNG alone is `rejected`. Correct
  under requirement 3. Confirmed live.
- **The read→patch window** on an append. Accepted in ADR 79.
- **Text and file bookmarks duplicate on retry**. ADR 41's window, stated in the README.
- **`appendedNote` trims the existing note's trailing whitespace**. Deliberate and tested.
- **`413` before anything landed is `rejected`**. Permanent for that file. Confirmed live.
- **Staging**: `karakeep` joins `stack` only, and is published only through `edge` on
  `127.0.0.1:${STAGE_PORT_KARAKEEP}` (`agent-stage` derives that from the `ports` file), with Caddy
  exposing `/_inspect` alone. `compose.test.ts` passes.
- **The full-stack harness imports the fake by relative path**. Same as `dav.ts`.
- **`/dashboard/preview/<id>`** exists at v0.36.0. Unauthenticated it redirects to sign-in.

---

## Must uploads be buffered in memory?

No. Probed against `kk-test` with a throwaway script, outside the repo, sending a PNG header followed
by zeros:

| Body | 1 KB | 5 MB | 49 MB | 52 MB (over cap) | 200–300 MB | Peak RSS |
|---|---|---|---|---|---|---|
| `FormData` + `Blob` (today) | 200 | 200 | 200 | 413 after the whole body | 413 after the whole body | 248 MB at 49 MB, 481 MB at 200 MB |
| Hand-built multipart `ReadableStream`, `Content-Length`, `duplex: "half"` | 200 | 200 | 200 | 413 after ~5 MB sent, 37 ms | 413 after 5–90 MB sent, 36–83 ms, 5 of 5 runs | flat, ~75 MB |
| Same stream, no `Content-Length` (chunked) | **500** | **500** | | | | |

What the server does: `uploadBodyLimit` is Hono's `bodyLimit` at `MAX_ASSET_SIZE_MB` + 1 MiB. With
`Content-Length` and no `Transfer-Encoding`, it checks the header and refuses at once, before reading
the body. Without one, it reads and counts, then rebuilds the `Request`. Under Karakeep's Next.js
runtime that rebuild throws `TypeError: Cannot read private member #state` (server log), so **a
chunked upload is a 500, read as `unreachable`, and retried until abandoned**. A known
`Content-Length` is mandatory. The server then parses the whole form in memory itself, but that is
Karakeep's memory.

The options:

- **Hand-built stream with `Content-Length`** (arena's S3 pattern). This works. Memory stays flat
  whatever the size, and an oversize file is refused after a few MB instead of after reading 256 MiB
  into the daemon.
  - The cost is about 30–40 lines: a random boundary, the part header, the file's bytes from
    `open()`, the closing boundary, and `Content-Length` = header + `asset.bytes` + trailer.
  - The filename in `Content-Disposition` must be escaped the way WHATWG form encoding does (`"` →
    `%22`, CR → `%0D`, LF → `%0A`). Karakeep then replaces non-ASCII with `_`, as it already does.
  - It trusts `asset.bytes` to match the stream. On a mismatch undici throws, which becomes
    `unreachable`. Arena makes the same bet.
  - The fake already accepts it. It should be made to refuse chunked bodies, as in #3.
- **A stream-backed `Blob` in `FormData`.** Not available. Node has no public lazy `Blob`, and
  `FormData.append` copies the blob's internal handle into a `File`, so an overridden `stream()` is
  never read. Not worth the hack.
- **`fs.openAsBlob`.** It would work, because undici streams a file-backed blob and knows its size.
  But the adapter only receives `DeliveredAsset.open()`. Exposing a path, or a `Blob`, from the port
  crosses ADR 60 (the host owns the paths) and does not fit a blob store that is not on disk. Not
  worth it.

**Which caps bound memory.** With buffering, the bound is notemap's `maxUpload`, 256 MiB by default
and configurable upward. Each delivery in flight can hold roughly 2–3× its largest file. Karakeep's
`MAX_ASSET_SIZE_MB` (50 MiB) bounds nothing on notemap's side, because it applies only after the body
is sent. 50 MB is only the effective bound if the adapter refuses first. A guard before reading has
its own problem: the adapter cannot learn the server's configured cap, since no API exposes it. A
fixed 50 MiB guard would refuse files from a server whose operator raised the cap, so getting it right
needs an account setting.

**Recommendation: stream, with `Content-Length`.** It is a small, contained change in `api.ts`, a
pattern the repo already uses, and it makes a size guard unnecessary, because Karakeep's own `413`
comes back almost at once. If the developer prefers to keep buffering, then:

- correct the comment and the README claim
- add a guard that leaves out a file whose `asset.bytes` exceeds 50 MiB before `open()`, with an
  optional `maxAssetMb` on the account for raised caps
- name the left-out file in the note, as an unsupported type already is

Without the guard, a 256 MiB file costs about half a gigabyte to learn it was too big.

---

## Not verified

- Whether Karakeep's web UI, browser extension or mobile apps store URLs canonically. That decides
  how often a person's own bookmark falls into #1's residual duplicate case. A browser extension
  reading `tab.url` gets the canonical form. A URL pasted into the web UI may not be.
- Lists shared with the key's user as `editor` or `viewer`. There was no second user on `kk-test`.
- `pnpm test:stack` and mutation runs. Not run. The staging stack's URL never arrived.
- Upload behaviour through a reverse proxy in front of Karakeep, for example nginx's default
  `client_max_body_size` of 1 MB. That applies to buffered and streamed uploads alike.

---

## Resolution

Checked 2026-12-12 against this branch. Paths are under `packages/adapters/destination-karakeep/src/` unless they say otherwise. I read the code and tests; I did not re-run the live Karakeep checks.

1. **Fixed.** `url.ts:15-35` (`keepableUrl`) sends the parser's form where it begins with its normalised form, and the normalised form with its fragment otherwise. ADR 79 has an amendment, "the lookup sees only what begins with its own form" (`docs/adr/0079-…md:86`).
2. **Fixed.** `bookmarks.ts:164-182`: words are held only where a whole `---`-separated block equals them ("Words that are only part of a block are not held").
3. **Fixed.** `testing/karakeep-server.ts:237` matches stored URLs by prefix (`each.url.startsWith(wanted)`), it sniffs content (`:85-96, :192`), and it refuses a body with no `Content-Length` (`:173`) and an oversize one (`:177-180`).
4. **Fixed.** `api.ts:119` sends a stream body with `duplex: "half"`; the README says a file is "streamed, never held whole, with its length said up front".
5. **Fixed.** `docs/research/karakeep-api.md:65` records the resave; ADR 79 is amended rather than edited; the README is corrected. I did not re-read `core.md` line by line for the same claim.
6. **Fixed.** `api.ts:238-246` returns the sniffed `contentType`; `destination.ts:316-319` picks the asset type from it and names the file when Karakeep reads it as something a bookmark cannot hold.
7. **Fixed.** `bookmarks.ts:108-130` (`merged`) makes one bookmark per normalised link, with each line's words as a block.
8. **Fixed.** `packages/output-markdown/src/link.ts:64` splits on `/\r?\n/`.
9. **Fixed.** `api.ts:391-413` reads `error.message` as issues and gives each as `path: message`.
10. **Fixed.** `destination.ts:114` continues past a refused bookmark, and `:154` names every refused one ("N of M bookmarks did not go: …").
11. **Fixed.** `link.ts:67-69` (`MARKDOWN`, `ANGLED`) take `[t](url)` and `<url>` as links; the Status line records the decision; the plan says ADR 80 is amended.
12. **Fixed.** `api.test.ts`, `candidates.test.ts`, `locate.test.ts` and `url.test.ts` exist beside their modules.
13. **Fixed.** `docs/plans/done/karakeep-destination.md:87,99` are `[x]`.
