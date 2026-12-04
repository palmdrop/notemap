# 77. The command line runs on Bun and draws with OpenTUI

**Date**: 2026-12-03
**Status**: Accepted. Narrows [ADR 5](0005-typescript-now-rust-later.md) ("Bun is not inherited")
for one package.
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

A Linux machine needs what Raycast gives the Mac: a capture a keystroke away that holds what it was
given while offline and sends it later. The answer is a command line and a capture box in a
terminal, over the client and its filesystem store. It starts on every keystroke that opens it, is
installed through Nix, and wants one file to install. ADR 5 put the project on Node and said Bun is
not inherited. What should this one package run on, and what should draw its capture box?

---

## Decision drivers

- **Start time** is the feature: the box is opened, typed into and closed in seconds.
- **One binary** is what a flake and a `brew`-less Mac install most easily.
- **The client is TypeScript.** Leaving it means writing the outbox, the leases and the store again.
- **Tests run on Vitest under Node** across the workspace, and CI knows nothing else.

---

## Considered options

1. **Bun, compiled, with OpenTUI** — a terminal UI library with a native core and imperative
   renderables.
2. **Node, bundled with esbuild, with Ink** — React in the terminal.
3. **Rust, with Ratatui** — a second implementation of the client.

---

## Decision outcome

Chosen: **Bun, compiled, with OpenTUI**, because it starts in tens of milliseconds, compiles to one
file carrying its own runtime and OpenTUI's native library, and runs the workspace's TypeScript
source as it stands.

The package keeps to `node:` APIs everywhere but the capture box's drawing, so its tests run on
Vitest under Node like every other package's, and CI needs no Bun. OpenTUI is used through its core
renderables rather than its React binding, which would have pulled a newer React into the lockfile
under the Raycast extension's `@raycast/utils`.

### Consequences

- **Good** — one binary, quick to start; the client is reused whole.
- **Bad** — two runtimes in one repo. The binary is large, about 120 MB, being a runtime.
- **Bad** — `bun build --compile` resolves every platform's native package OpenTUI names, so the
  build marks all but the target's as external.
- **Neutral** — the capture box's drawing is not covered by the test run; what it decides is kept
  out of it, in modules that are.

---

## Pros and cons of the options

### Bun, compiled, with OpenTUI

- **Good** — measured: a capture into the store in about 60 ms from a cold start, the compiled box
  drawn in about 60 ms.
- **Good** — bracketed paste reaches a renderable as its own event, which is what a dropped path
  arrives as.
- **Bad** — young: 0.9, and an API that has moved between releases.

### Node, bundled, with Ink

- **Good** — one runtime; React is familiar from the Raycast form.
- **Bad** — a single binary needs Node's SEA or a wrapper; React's start cost is paid on every open.
- **Bad** — the same React-version collision as OpenTUI's binding.

### Rust, with Ratatui

- **Good** — the smallest binary and the fastest start; learning Rust is a goal of the project.
- **Bad** — ADR 5 keeps the client in TypeScript until the domain settles. A second client is a
  second outbox to keep in step, for a box that types a note.

---

## More information

[cli.md](../specs/cli.md); the plan, [cli-tui.md](../plans/cli-tui.md). Revisit if OpenTUI's API
stops settling, or if Node's own single-executable story makes the second runtime unnecessary.
