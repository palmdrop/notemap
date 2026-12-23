# @notemap/seed

Fills a pool with the states worth looking at, over `/v1` and nothing else.

It exists twice over: the full-stack suite seeds a daemon it started, and `pnpm seed` fills a
development pool so the shell has something to draw. Both get the same pool, because both call the
same function against the same surface a client would.

```sh
pnpm seed                          # http://127.0.0.1:4747
pnpm seed --url http://host:4748
pnpm seed --password-file ~/.config/notemap/password --fixtures stage.json
```

## A daemon behind a password

`password` (`--password-file`, or `NOTEMAP_PASSWORD` in the environment) signs in through
`POST /v1/session`, as the shell does, and sends the session cookie with everything after. `name`
defaults to the daemon's own default. Without a password nothing is sent, and a daemon holding a
credential refuses the first capture.

## A fixture

`fixture` (`--fixtures <file>`, JSON) names destinations and routing templates to make before
seeding. Each is matched by name, so seeding twice makes each once.

```json
{
  "links": "http://pages/",
  "destinations": [
    { "name": "Vault", "kind": "filesystem", "settings": { "root": "/data/vault" } },
    { "name": "Board", "kind": "arena", "settings": { "account": "arena" } }
  ],
  "templates": [
    {
      "name": "To the board",
      "destination": "Board",
      "capability": "create",
      "arguments": { "channel": "seeded" },
      "triggerTag": "route/board"
    }
  ]
}
```

A fixture holds at most 22 templates and 70 notes; the seed refuses one holding more.

With a fixture, routing is by trigger tag: one capture per template, carrying its tag, so the pool
routes it after the trigger window. The one-item-per-destination routing below does not run.
`links` is the address a capture's link points under, so a stage's page server has something to
preview. It is put into the seed's first queued capture, and into any queue capture or template's
capture that says `"link": true`.

A template may carry `asked`, as `POST /v1/templates` takes it, and `firedWith`, the values its
seeded capture gives for those fields. `firedWith` is the seed's and is not sent with the template.

`notes` are written before any template fires, so a template can file into one: each is captured
with its `text` and routed by hand to its destination with its `capability` and `arguments`. That is
the only way `/v1` can put a file somewhere, so each note is also an item in the pool, routed.

```json
"notes": [
  {
    "destination": "Vault",
    "capability": "create",
    "arguments": { "filename": "todo.md" },
    "text": "## Next\n\n- [ ] book the dentist\n\n## Someday\n"
  }
]
```

`queue` is captures left in the queue, each with its `text`, any `tags`, and a `picture`
(`{ "width": 1200, "height": 800 }`, up to 4096 pixels a side) drawn by the seed and attached as a
PNG.

A queue capture, a note or a template may say when it was captured: `daysAgo`, whole days before
the day the seed runs, and `at`, `HH:MM`, both in UTC, noon where `at` is absent. A capture is never
made later than the seed runs, so one `at` later today is made as the seed runs. A pool seeded on
any day then holds captures from today, this week and earlier. The seed counts back from
`now` (`seed()`'s option, the clock where absent). Only the capture time can be set this way: when
an item was processed, and every entry in the log, is the daemon's time as the seed runs.

```json
"queue": [
  { "text": "call the plumber back", "at": "08:10" },
  { "text": "book the train", "daysAgo": 1, "tags": ["errand"] },
  { "text": "the first snow", "daysAgo": 400 }
]
```

## What it leaves behind

Seven captures, deterministic: fixed ids, fixed times, fixed words. A fixture's queue comes on top,
and its captures that say `daysAgo` or `at` move with the day the seed runs. Two sit in the queue,
one is marked processed, one is archived, one carries a drawn 1200×800 picture, and two are routed —
one per destination the daemon reports, or one per fixture template instead.

`seed()` answers with the ids it used, by the state each was left in, so a test can assert on them
without reading the pool back.

Capture is idempotent on `sourceItemId`, and a decision the pool has already recorded answers 409,
which the seeder reads as agreement. A capture that says `daysAgo` or `at` and is already in the
pool is left as it was first made, on whichever day that was. Seeding the same pool twice therefore
changes nothing. Pass
`offset` to add a second set alongside the first instead; a fixture refuses it, since its ranges
would overlap.

A pool seeded before the seed drew its pictures and dropped most links cannot be seeded again: the
seed's own image keeps its asset id with other bytes, and a capture that lost its link is the same
id with another payload, which the pool refuses. Seed a fresh pool.

## What it expects to find

Routing is the one part the seeder leaves to whoever is seeding: destinations are pool state now,
so they can be made over `/v1` — but which ones a pool should hold is not the seeder's to decide.
It routes one item to each destination `GET /v1/destinations?by=name` reports, by name, so a second
seeding pairs each item with the destination the first one sent it to, asking each what it can do before it sends anything. What that leaves behind is the daemon's
business:

- a destination whose root exists takes the delivery, and the record reaches `delivered`;
- a destination whose root does not takes it too — `destination-fs` describes itself without
  touching the disk — and the record stays `pending`, retried, which is the "owed" state;
- a retired one is passed over, and so is one that answers `undescribable` or `unusable`, since
  routing to any of the three is refused.

Make one of each of the first two to get both states. The daemon's own payload types and
sources are likewise its own: the defaults here are the shell's — source `web`, payload type
`note`, and the picture in slot `000` — and every one is an option.
