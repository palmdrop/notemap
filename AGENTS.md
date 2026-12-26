# NOTEMAP

Notemap is a quick way of capturing and processing notes, and routing the contents of these notes to other knowledge-management systems.  
See `/docs` for further details.

## Rules

Design and process

- Consult me before choosing a language, library, or making any other major decision.
- Nothing stored is lost or reshaped without a migration that keeps it: there is a live pool. See
  [What this project is](#what-this-project-is).
- A change that needs the operator to act at upgrade, beyond running the new image, says so in its
  PR title, and goes to me before it lands.
- Design interfaces, architecture and module APIs together with me, unless told otherwise.
- Say so and make the case when you see a better pattern, even where a doc states the opposite. Never quietly implement a shape you believe is wrong.
- Push back when I write code or define interfaces that contradict a spec or ADR — then concede if I confirm that is the shape I want.
- Change the doc and the code in the same change, and get my confirmation before either lands.
- Read `CONTEXT.md` and use its words. Fix a term there rather than inventing a synonym.

Code

- Comments are the exception. Do not restate the code, do not explain rejected alternatives, do not point at discussions, ADRs or other docs.
- Before writing one, two questions: would a reader ask _why_ here, and can the code itself answer it? Write the comment only if the answers are yes and no.
- A comment that claims a count, a caller, or _only_, _always_ or _never_ is backed by a test or a type, or the claim comes out of the comment.
- Reuse before adding: search for an existing helper or module before writing a new one.
- Two near-copies of one behaviour become one. Where they differ in ways a person using the app
  would not notice, and nothing is lost, pick one and change the other: code that is easy to read,
  find and change outranks staying identical. Stored data still changes only by migration, and the
  spec says what the behaviour now is.
- Keep files small and grouped by concern, in folders. Tests live beside what they test.
- Reach across a top-level `src/` folder through an alias, where one exists: `#folder/*` from
  the package's own `imports` field, `$folder` in the UI. Relative is for reaching within your
  own folder, and for crossings no alias covers.

Git

- Branch per plan, `agent/<plan-file-stem>`. Never commit to `main` directly.
- Keep `origin` on HTTPS — `https://github.com/palmdrop/notemap.git`. Never change it to `git@github.com:`.
- Never comment on, reply to or review a PR; findings go in `docs/reviews/`, everything else in the session.
- Rebase onto `main`, never merge it in: a branch carries no merge commits.
- Force-push only an `agent/*` branch, after a rebase, with
  `--force-with-lease=<branch>:<sha you last pushed>`. Never `main`.
- Use conventional commits. Specify part of the app, i.e "feat(client): a clear statement indicating what has changed".

Verification

- Run `pnpm check` when you finish a feature or a larger test: typecheck, lint, then the tests as
  `pnpm test:quiet`, which prints its own command and nothing else. On a non-zero exit, re-run the
  failing package with `pnpm --filter <package> test` to see why.
- You never see console output from passing tests: Vitest hides it in an agent session. To
  check for log noise, read the CI run's logs or run `env -u AI_AGENT -u CLAUDECODE pnpm test`.
- `pnpm test:stack` is not part of finishing a feature. Run it after a change that crosses the
  layers — the HTTP surface, the host's wiring, the client's transport, the config file.
- `pnpm --filter <package> mutation` is not part of finishing a feature either. Run it while
  designing or reworking the decisions a package makes, not after wiring something in.
- A new test must fail with its fix reverted: revert the fix, watch the test fail, restore it.
- A type error at a handler's response, or a response the daemon's tests refuse, is drift between
  core and `/v1`. Fix the schema or the handler, never cast.
- Resolve every issue before you commit or state that you are done.
- A branch can be staged with `agent stage <branch>`: the daemon built from it, with a destination
  of every kind behind it, seeded. See `.claude/stage/README.md`.

---

The rest of this file is the reasoning behind those rules.

## What this project is

This is a learning project. Interface design, architecture and module apis should be designed in tandem with me, the developer, 
unless otherwise instructed. Before choosing language, library or other major decisions, consult me. When I write code or define interfaces, push back if they contradict specs or ADRs, but ultimately concede if I confirm this is the shape I want. Update the docs accordingly.

Notemap has a live pool. One person runs it daily and relies on what it holds, so it is not
greenfield any more ([ADR 81](docs/adr/0081-a-live-pool-changes-only-by-migration.md)). Nothing that
is stored may break, be lost, or change shape without a migration that runs on its own at upgrade
and keeps everything. This covers:

- the pool and auth databases;
- the blobs;
- the mirror's format;
- a client's store and its outbox;
- `config.toml`;
- notes a destination has already written.

Never propose dropping, resetting or rebuilding from the mirror as a way to change one of them. A
change that cannot keep everything goes to me first, with what it would lose. Code, specs and `/v1`
between the shells in this repository still change freely, with every client updated in the same
change.

Privacy, data ownership, self-hostable, local-first, offline-friendly, are important keywords for the project.

## How settled any of this is

Less than the docs sound. They are written in decided language because a decision is only
useful if it is stated plainly — not because the question is closed. The API is still being
explored; no ADR, spec or standard outranks a better idea.

So: if you see a better pattern, a cleaner interface, a simpler implementation, **say so and
make the case**, even where a doc states the opposite. An ADR tells you what was known and
what was weighed at the time — read it so you argue with the reasoning rather than around it,
then argue. Quietly implementing the documented shape while believing it is wrong is the
failure mode here; disagreement is not.

What is not loose is that **docs and code must agree** — this is spec-driven development.
That cuts both ways:

- Changing behaviour means changing the doc that describes it, in the same change.
- Don't retrofit a doc to match code you already wrote, and don't code against a doc you
  think is wrong without raising it first.
- Propose the doc change and the code change together, and get my confirmation before either
  lands. Reversing a decision worth the reasoning gets a new ADR (or a superseding note), not
  an edit that erases the old one.

## Where things are written down

- `CONTEXT.md` — the glossary. Use these words and avoid the listed alternatives. If a term is
  missing or wrong, fix it there rather than inventing a synonym.
- `docs/adr/` — decisions and the reasoning behind them, as it stood on the date at the top.
  `docs/adr/README.md` lists each with its status and the later ADRs that changed it.
- `docs/specs/` — what each piece is, in observable terms, as it is now. `core.md` is the domain.
  A part that is not built says so where it is described.
- What shipped, and when, is git history, never a spec: `git log --first-parent --oneline
  <tag>..<tag>`, or `gh release view <tag>`. A PR's plan is named by its branch,
  `agent/<plan-file-stem>`: `gh pr view <number> --json headRefName`. The plan is
  `docs/plans/<stem>.md` while open and `docs/plans/done/<stem>.md` once Done.
- `docs/standards.md` — principles, formats, interop contract.
- `docs/exploration/` — frozen. The design phase these were derived from, kept as rationale.
  Where it disagrees with an ADR, the ADR wins.
- `README.md`- general information about Notemap, user- or developer-facing. THIS FILE IS WRITTEN
  by hand, by the developer. Do not edit. You may, however, suggest edits and additions.

## Map

Two flows carry most changes:

- **Leaving.** A capture lands in the pool. A person routes it, or a trigger tag fires a routing
  template (`core/src/pool/templates/`). The route writes a routing record and a job
  (`core/src/pool/routing/`). The daemon's delivery runner leases the job
  (`daemon/src/destinations/runner.ts`), and the destination's adapter makes the delivery.
- **Asking.** A shell draws `@notemap/client`, which writes to its outbox and reads through its
  cache, and speaks `/v1`. A daemon route (`daemon/src/routes/<resource>/`) calls core.

Each package, its job, and where to start reading it, relative to its `src/`:

| Package | What it owns | Start at |
| --- | --- | --- |
| `packages/core` | The domain: pool, items, tags, routing, jobs, the mirror's model; ports for the rest | `index.ts` |
| `packages/client` | A shell's view of a pool: cache, outbox, session, sync over `/v1` | `client.ts` |
| `packages/capture` | Capturing for the CLI and Raycast: words, tags, attachments, the outbox's state | `capturing.ts` |
| `packages/output-markdown` | A delivery rendered as a markdown note | `index.ts` |
| `packages/relay` | What every relay shares: capturing over `/v1`, the tally, the poll loop, the config's pool and secrets | `relay.ts` |
| `packages/adapters/store-sqlite` | Core's `PoolStore` on SQLite, and its migrations | `index.ts` |
| `packages/adapters/blob-fs` | Blob storage on disk | `store.ts` |
| `packages/adapters/mirror-fs` | Writing the mirror to disk | `writer.ts` |
| `packages/adapters/schema-ajv` | Core's `SchemaValidator` over ajv | `index.ts` |
| `packages/adapters/destination-folder` | What both folder destination kinds share: the delivery, over a `Medium` each kind implements; targets, naming, rendering a note; and the contract suite | `delivering/deliver.ts` |
| `packages/adapters/destination-fs` | Destination kind: a folder on disk | `index.ts` |
| `packages/adapters/destination-webdav` | Destination kind: a WebDAV folder | `index.ts` |
| `packages/adapters/destination-arena` | Destination kind: an are.na account | `index.ts` |
| `packages/adapters/destination-karakeep` | Destination kind: a Karakeep account | `index.ts` |
| `packages/plumbing/fs` | Writing a file whole: replacing by rename, creating by link, the temporary beside it | `write.ts` |
| `packages/plumbing/http` | A request carrying a credential, refusing redirects; deadlines on a request and on bytes | `request.ts` |
| `packages/plumbing/log` | The logger every app uses | `create.ts` |
| `packages/plumbing/sqlite` | Opening a database, migrating it, statements | `open.ts` |
| `packages/plumbing/text` | Folding, matching and clipping words | `index.ts` |
| `apps/daemon` | The host: config, auth, HTTP routes, runners, wiring | `main.ts` |
| `apps/ui` | The web shell, SvelteKit | `routes/+layout.svelte` |
| `apps/cli` | The terminal shell | `main.ts` |
| `apps/raycast-extension` | The Raycast shell | `capture.tsx` |
| `apps/relay-arena` | Relay: a watched are.na channel into the queue | `index.ts` |
| `apps/relay-memos` | Relay: Memos into the queue | `index.ts` |
| `tests/integration` | Core through real adapters | `fixture.ts` |
| `tests/full-stack` | The daemon binary driven by a real client (`pnpm test:stack`) | `harness/` |
| `tests/seed` | A pool filled over `/v1` with states worth looking at | `seed.ts` |
| `tests/stage` | Fake upstreams for a staged branch | `arena/main.ts` |

`pnpm lint` fails while a package is missing from this table, or a file it names is gone.

## Coding guidelines

Do not write comments that refer to discussions, ADRs or other docs, unless particularly justified. 

Only write comments that describe decisions that are unexpected. Code and comments should be self-contained.

Comments are the exception, not the habit. Do not restate what the code does, do not explain why
an alternative was rejected, and do not write a paragraph where the code is already clear — that
reasoning belongs in the docs, which the code never points back at. A comment that claims a
guarantee must be one the code actually enforces; a stale or false comment is worse than none.

Keep files small and grouped by concern, in folders. Group first by what a caller asks for (a
resource, a surface, a part of the pool) and split by layer only inside it:
`routes/tags/{routes,handlers,schemas,statuses}.ts`. What several groups share sits in a
`shared/` folder beside them. A flat directory of everything is not a structure, and neither is
one folder per layer. Tests live beside what they test.

Within a folder, import relatively. Reaching across a top-level folder under `src/` goes through
an alias where one exists — `#types/domain/ids`, not `../../types/domain/ids` — which leaves `..`
saying one thing: the folder the file belongs to.

Aliases live in the `imports` field of the package's own `package.json`, and in
`apps/ui/vite.config.ts` for the app ([ADR 0025](docs/adr/0025-cross-folder-aliases-live-in-the-imports-field.md)).
A package names the folders it aliases and stops there; `apps/daemon` names none, and a crossing
no alias covers stays relative. Add an entry where a folder is reached across often enough to
earn one and convert its callers in the same change. Lint fails a relative import into an
aliased folder from outside it, in the packages that have an `imports` field and in `apps/ui`.
Nothing else here is checked.

## Git

- **`origin` is HTTPS** — `https://github.com/palmdrop/notemap.git`. Credentials come from
  `gh` on the host and from `GH_TOKEN` in a container. Never change it back to
  `git@github.com:`: the SSH key on this machine is passphrase-protected and no agent
  session has an `ssh-agent`, so a push over SSH dies with `Permission denied (publickey)`.
- Branch per plan, `agent/<plan-file-stem>`. Never commit to `main` directly.
- **No merge commits.** GitHub refuses a push whose branch contains one, so a branch is brought up
  to date by rebasing onto `main`. A PR left behind `main` is fine, since CI runs on the PR merged
  with `main`, and the squash merge does the rest. One that conflicts is rebased and force-pushed.
- **Force-push is for `agent/*` branches only**, after a rebase, and always with the lease pinned:
  `--force-with-lease=<branch>:<sha you last pushed>`. The developer may have pushed to the branch
  since, and a pinned lease refuses rather than dropping their commits. `main` is never
  force-pushed.

## Verification

When you are done implementing a feature, or making a larger test, run typecheck, tests and linters. 
Resolve any issues before commiting or stating that you are done. A test that still passes with its
fix reverted checks nothing; most of the vacuous tests found in review were that.

The full-stack suite is deliberately outside all of that. `pnpm -r test` skips it for want of a
`test` script, and `pnpm test:stack` runs it: a daemon spawned per test, on a real port, driven by
a real client. Run it after a change that crosses the layers — the HTTP surface, the host's wiring,
the client's transport, the config file — or when asked, and leave it alone otherwise. CI runs it
on every pull request and on every push to `main`, which is what keeps it honest without anyone
paying for it locally.

Run the tests as `pnpm test:quiet`: `pnpm test`, the recursive run, with pnpm's reporter silent.
It prints its own command and nothing else — not even the failures — and says what happened
through its exit code alone, which is all a green run has to say and is worth the few lines a
full run spends per package. When it exits non-zero, re-run the package that failed with
`pnpm --filter <package> test`, or run `pnpm test` in full, and read it there. This is for
agents, whose context the noise costs; run them however you like by hand.

`--no-sort` is what keeps the slow packages from queueing behind the fast ones. Recursive pnpm
runs a script in dependency order by default, so `tests/integration` waits for `@notemap/core`
to finish *testing* — and no test needs that, because every package exports its TypeScript
source and nothing is built before a test run. A package that one day needs a built dependency
breaks this, and would have to be given its own step.

`pnpm test` gives a test and a hook 20s, for the same parallel run. Several packages at once each
start a worker per core, and a test that takes 300ms alone takes two seconds there on an idle
machine, and past Vitest's default of five once a second checkout is testing beside it. A test
that hangs still fails, a little later.

## Mutation testing

`pnpm --filter @notemap/core mutation` runs Stryker over one package: it changes the code in small
ways and reports which changes no test objected to. A survivor is a decision nothing checks, and is
worth reading; the score itself is not a target.

Run it when you are designing or reworking the logic of a package — core, the destination adapters,
`output-markdown`, the client — and not when you have wired something in, where the decisions being
made are somebody else's. It is never part of finishing a feature and `pnpm test` never runs it:
the whole set is minutes, and `pnpm -r --no-sort mutation` runs every package that has opted in.

What the run says is honest only about a package's *own* tests. A mutant marked no-coverage is
usually code another package exercises — `fixedFrontmatter` is tested from `destination-arena`, the
markdown renderers from the daemon — so read the covered column and leave those to the integration
suite. Some survivors cannot be killed at all: a guard against something the types already rule
out, a comparison whose other branch no input can reach.

`stryker.base.mjs` holds what every package's run shares. Its two deliberate exclusions: the
wording of a string is not behaviour, and module-level code is not worth re-running every test for.
