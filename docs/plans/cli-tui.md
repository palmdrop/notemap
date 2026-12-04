# A command line and a terminal capture box

**Date**: 2026-12-02
**Status**: In progress
**Spec**: `docs/specs/cli.md`, `docs/specs/shell.md`, `docs/specs/client.md`
**Closed**:

---

## Goal

On any Linux (Wayland first) and on macOS, `notemap capture` and a bare `notemap` TUI start
instantly whether or not the pool is reachable, put the capture — words, tags, asked arguments,
attachments — into an on-disk outbox, and a user service started from a flake's home-manager module
sends it to the pool once it can be reached.

---

## Settled

- Runtime: Bun, shipped as `bun build --compile`. TUI: OpenTUI.
- Build nothing a native tool does: fzf over `fd` and the system's file dialog (zenity or kdialog on
  Linux, `osascript` on macOS) for picking, the terminal's paste and drag-and-drop for paths,
  `wl-paste` / macOS clipboard for an image.
- Source `cli` for the command line and the TUI alike.
- Config at `~/.config/notemap/cli.json` — `url`, `tokenFile` — with `NOTEMAP_URL` and
  `NOTEMAP_TOKEN` over it. The store under `$XDG_DATA_HOME/notemap` (macOS: Application Support).
- Neither `capture` nor the TUI waits on the network. Each holds the capture in the outbox and
  exits; the drain service sends it, however slow the link. `--wait` is the opt-in for a script
  that needs to know it landed. The TUI reads tags and templates from the cache and refreshes them
  in the background, never ahead of the first key.
- Packaging: a flake with the package and a home-manager module for the drain service.
- The capture logic the Raycast extension holds moves out of it, into `@notemap/client` or a shared
  package, rather than being copied.

## Unknowns

Settled by a spike on 2026-12-03:

- ~~Bun over the workspace~~ — Bun runs the client and the filesystem store from source, links,
  `imports` aliases and leases alike: a capture with an attachment into a fresh store in ~60 ms.
- ~~OpenTUI under `--compile`~~ — it compiles, carrying the native library, once every other
  platform's package is marked external. The box draws in ~60 ms.
- ~~Testing under Bun~~ — Vitest under Node, with `node:` APIs everywhere but the box's drawing.
- ~~A hung request~~ — the client already gives every request a timeout, under the outbox's lease.
- ~~Where the shared logic lands~~ — `packages/capture`, `@notemap/capture`. The UI's reading of
  asked arguments is its own, cached per step and tied to its components; the client stays free of
  `node:fs`.
- ~~Nix and pnpm 11~~ — nixpkgs' `fetchPnpmDeps` with `pnpm_11` reads the lockfile as it stands,
  filtered to `@notemap/cli...`. Nixpkgs no longer builds for x86_64-darwin, so the flake doesn't
  either. _(2026-12-03)_

Still open:

- **What a drop pastes.** Terminals differ: a quoted path, a `file://` URI, several separated by
  spaces or newlines. The box accepts all three; only foot, kitty and Ghostty on the laptop will
  say whether that is everything.

---

## Tasks

### Phase 0 — Spec and decisions

Depends on nothing. Confirmed by the developer 2026-12-03 ("go ahead").

- [x] Branch `agent/cli-tui`, worktree `~/repos/notemap-cli-tui` _(2026-12-02)_
- [x] `docs/specs/cli.md`: the commands, flags, exit codes, config and store locations, what
      `--wait` waits for, how the watcher retries, what the TUI offers offline _(2026-12-03)_
- [x] ADR 77: Bun and OpenTUI for the CLI shell, beside ADR 0005's TypeScript _(2026-12-03)_
- [x] `CONTEXT.md`: the CLI as a shell; `cli` as a source _(2026-12-03)_
- [x] Commit _(2026-12-03)_

### Phase 1 — The capture logic leaves the Raycast extension

Stacked on `agent/raycast-capture-errors` (#136), which edits `submitting.ts` and `client.ts`.

- [x] Compare `capturing`, `attached`, the media-type table, `chosen` and `asked.ts` with what
      `apps/ui` does; settle the home — `@notemap/capture` _(2026-12-03)_
- [x] Move them, with their tests; the Raycast extension imports them _(2026-12-03)_
- [x] Tags and asked arguments travel in the capture, as the UI's do, so a capture is held whole
      or not at all and the partial capture is gone _(2026-12-03)_
- [x] Commit _(2026-12-03)_

Verify: `pnpm -r --no-sort --silent test`, typecheck and lint green; the Raycast extension's tests
unchanged in what they assert, but for the partial capture, which no longer exists.

### Phase 2 — `apps/cli`: config, store, `capture`

Depends on phase 1.

- [x] Prove Bun runs the client and the filesystem store from the workspace (the first unknown) _(2026-12-03)_
- [x] Settle the testing question — Vitest under Node _(2026-12-03)_
- [x] Config and token, env over file _(2026-12-03)_
- [x] `capture [text|-] [-t tag]… [-f file]… [-c] [-a tag.field=value]…`: enqueue, exit _(2026-12-03)_
- [x] `--wait`, with a bound _(2026-12-03)_
- [x] Commit _(2026-12-03)_

Verify: with the daemon stopped, `notemap capture "x" -t a -f pic.png` exits 0 at once and leaves
an operation in the outbox; with a staged daemon (`agent stage`), `--wait` exits 0 once it lands.

### Phase 3 — `outbox`, `tags`, `drain`

Depends on phase 2.

- [x] `outbox`: what waits, its state, and a refusal's reason; `dismiss` _(2026-12-03)_
- [x] `tags`: from the cache, one per line, for completion and fzf _(2026-12-03)_
- [x] `drain`: once, reporting what is left _(2026-12-03)_
- [x] Shell completion for bash, zsh and fish, tags from `notemap tags` _(2026-12-03)_
- [x] Commit _(2026-12-03)_

Verify: a capture made offline is listed by `outbox` and gone after `drain` against a reachable
pool; `tags` answers with the daemon stopped.

### Phase 4 — `drain --watch`

Depends on phase 3.

- [x] Drains when the outbox directory changes, and on a backoff while anything waits _(2026-12-03)_
- [x] Refreshes the cached tags and templates after a drain that reached the pool _(2026-12-03)_
- [x] A bound on a request that hangs — the client's own request timeout _(2026-12-03)_
- [x] A closed client starts no drain: the drain a client queues once its probe answers leased what
      the next client over the store needed _(2026-12-03)_
- [x] Commit _(2026-12-03)_

Verify: with the watcher running and the daemon down, a capture waits; starting the daemon, it lands
within the backoff's ceiling; with the network up, it lands within a second of `capture` exiting.

### Phase 5 — The TUI

Depends on phase 3; independent of phase 4.

- [x] Note, tags from the cache with new ones typed, asked fields (closed and default values offline,
      the destination's list when it answers) _(2026-12-03)_
- [x] Attachments: a key for fzf over `fd`, a key for the native dialog, pasted or dropped paths,
      a clipboard image _(2026-12-03)_
- [x] The draft kept across launches, as the Raycast form keeps one — on every change, and on a
      closed terminal _(2026-12-03)_
- [x] Closes the moment the capture is in the outbox, saying it is held _(2026-12-03)_
- [x] Commit _(2026-12-03)_

Verify: launched from a hotkey into a floating terminal, the box takes keys before the pool answers;
each attachment route attaches on Wayland and on macOS.

### Phase 6 — Packaging

Depends on phase 4; phase 5 for the TUI in the binary.

- [x] `bun build --compile` _(2026-12-03)_
- [x] `flake.nix`: the package, and a home-manager module running `notemap drain --watch` as a
      systemd user service on Linux and a launchd agent on macOS, with `url` and `tokenFile` as
      options _(2026-12-03)_
- [x] A hotkey recipe for a floating terminal: Hyprland, Sway, GNOME, macOS — in the README
      _(2026-12-03)_
- [x] Commit _(2026-12-03)_
- [ ] On the NixOS laptop: the service drains a capture made offline once wifi returns; the file
      dialog and the clipboard's picture attach on Wayland

Verify: `nix build`, `nix flake check`, and the module evaluated in a home-manager configuration;
the service running on the NixOS laptop drains a capture made offline once wifi returns.

---

### Phase 7 — From the first use on the laptop

Depends on phase 5.

- [x] The draft keeps its attachments: paths as attached, a clipboard's picture written beside it;
      one gone by the next launch is dropped and named _(2026-12-03)_
- [x] `Ctrl+E` writes the note in `$EDITOR`, and `capture -e` does from the command line _(2026-12-03)_
- [x] `picker` in `cli.json`, and the module: `Ctrl+O` opens the dialog, ranger, yazi, lf or nnn
      _(2026-12-03)_
- [x] Commit _(2026-12-03)_
- [x] `Ctrl+D` twice clears the box and the draft; the key hints wrap, spaced rather than dotted
      _(2026-12-03)_
- [x] Commit _(2026-12-03)_

### Phase 8 — The review of the branch

Depends on phase 7. [Review](../reviews/cli-tui-2026-12-04.md).

- [x] The watcher: stops with a drain under way, drains what arrives during one, refreshes the cache
      only once nothing waits, exits 1 where the outbox cannot be watched _(2026-12-04)_
- [x] Refusals said by `drain`, the watcher and the box _(2026-12-04)_
- [x] The box: its decisions in `tui/state.ts` with tests, its layout in `tui/layout.ts`; the pool's
      clients closed with it; the picker read without the token; `Ctrl+C` left to a tool holding the
      terminal; a field starting on its default; `Ctrl+N`/`Ctrl+P` _(2026-12-04)_
- [x] `capture`: `-a` for an untagged tag, `--wait` with no `url`, standard input left alone beside
      `-f` or `-c`, a missing editor said _(2026-12-04)_
- [x] The draft written whole, and one box leaving another's pictures alone _(2026-12-04)_
- [x] The store under `notemap/cli`; `xclip` through XWayland; `tokenFile` a string and never in the
      store; the module's pickers checked against the code's; a CI job for the flake _(2026-12-04)_
- [x] Commit _(2026-12-04)_
- [x] From the laptop again: offers scroll to keep the highlighted one in view and are every tag in
      use; `Enter` takes a highlighted tag with nothing typed; `Ctrl+V` and `Ctrl+Shift+V` paste
      the clipboard's words as well as its picture; an empty paste reads the clipboard; the window
      is titled `notemap` _(2026-12-04)_
- [x] Commit _(2026-12-04)_

Verify: in tmux, with nvim and ranger — a note written in nvim comes back to the box; files chosen
in ranger attach; Escape and a reopen keep them; a moved one is named; `id=$(notemap capture -e)`
draws nvim on the terminal and leaves only the id in `id`.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Pure parts — flags, config, a pasted path's reading, the watcher's backoff — beside their code. The
outbox against a real filesystem store in a temp directory. `pnpm test:stack` after phases 2 and 4,
which cross the client's transport and the config.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Then add a `Shipped:` entry to every spec listed above**, dated, describing at a high level what landed and linking back to this plan. No implementation details, no granular tasks. A plan marked Done whose spec has no matching `Shipped:` entry is an error the `review` skill will flag.
