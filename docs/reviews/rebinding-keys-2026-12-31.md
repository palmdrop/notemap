# Review: Rebinding keys (PR #200)

**Date**: 2026-12-31
**Status**: Open
**Scope**: `git diff origin/HEAD...HEAD` on `agent/rebinding-keys`, at `511cdeff`
**Plan**: `docs/plans/done/rebinding-keys.md`
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/client.md`, `docs/specs/shell/actions.md`, `docs/specs/shell/settings.md`

---

## Outcome

| # | Outcome | Why |
| --- | --- | --- |
| 1 | Fixed in `7fc9af37` | The row says what did change and who still has the key, and pressing the key again asks again. `/v1` is unchanged. |
| 2 | Fixed in `7fc9af37` | |
| 3 | Fixed in `7fc9af37` | |
| 4 | Parked | The plan asks for a test that fails when an id is gone without a rename. No command has been removed yet. |
| 5 | Fixed in `7fc9af37` | The question holds the press. |
| 6 | Fixed in `7fc9af37` | `mod+y` is refused, and `settings.md` says so. |

---

## Overall

The implementation matches the plan, and the five specs, the mirror spec, `CONTEXT.md` and ADR 89
describe what was built. The migration keeps what is stored. Three bugs, none of which loses data. The
one to fix first is 1: **Take it** can stop halfway, and then the row reports a failure for a key that
did change and cannot be asked to finish.

`pnpm check` passes. Findings come from reading the code, except that `types` and `nameOf` were run
directly for 2 and 3. Nothing was tried in a browser, and `pnpm test:stack` was not run.

---

## Bugs

### 1. Take it can stop halfway, and pressing the key again does not finish it

`apps/ui/src/components/settings/keys/Keys.svelte:94` (`send`), `:127` (`give`), `:197` — Take it sends
one `PATCH` for this command and one for each command losing the key, stopping at the first failure.

```
Tag takes D → PATCH tag=D lands → PATCH discard=null fails (pool out of reach, or 422 pool-setting-full)
→ both are on D, and Tag's row shows the failure in red
→ press Tag, press D → found.chord === chordFor(id) → nothing is sent
```

The error reads as if Tag's key was not changed, when it was. `settings.md` says of a refused change
that "its key stands". The way out is Clear on the other row, which nothing suggests. The 422 is
reachable when Tag's entry is the 500th.

No test covers a failure on the second change.

Fix: when a later change fails, say what did land and which command still has the key. Alternatively,
let one `PATCH` carry the whole take, which changes `/v1` and is the developer's call.

### 2. A chord that edits text with a modifier still fires from a field

`apps/ui/src/lib/command/keys.ts:59` (`types`) — any chord starting `mod+` or `alt+` is treated as one
the field has no use for. `types` answers `false` for `mod+backspace`, `mod+delete`, `mod+arrowleft`,
`mod+home`, `alt+arrowleft` and `alt+backspace`, which delete a word or move the caret.

`pressed` (`apps/ui/src/lib/command/pressed.ts:32`) refuses only `mod` with `a`, `c`, `v`, `x` or `z`,
so the page accepts all of these.

```
Command palette given Ctrl+Backspace → deleting a word in the capture box
→ dispatch finds whileWriting && !types(key) → preventDefault, the palette opens, the word stays
```

`actions.md` and ADR 89 both say a key that "writes, deletes or moves the caret" never fires while the
field has the caret. Only `command-palette` is affected: it is the one command with `whileWriting`
whose key can be changed.

Fix: have `types` answer `true` for the deleting and caret-moving keys whatever modifier is held, which
also makes the row say the key does not work while typing.

### 3. A command id that is a property of every object breaks the log

`apps/ui/src/lib/command/catalogue.ts:161` — `nameOf` reads `RENAMED[id]` without checking that it is
its own key. For `constructor` or `toString` that is an inherited function, so `CATALOGUE[known]` is
`undefined` and the destructuring throws.

```
PATCH /v1/settings {"keys":{"command":"constructor","key":"x"}} → accepted, core not knowing the commands
→ a pool-setting-changed entry → the log reads its fact → setting() → nameOf("constructor") → TypeError
```

The log keeps its entries, so it would throw every time that entry is drawn. The shell never sends such
an id, so it takes another `/v1` client. `chosenUnder` and core's `chosenFor` already use
`Object.hasOwn`.

Fix: read `RENAMED` through `Object.hasOwn` too.

---

## Design

### 4. A command can be renamed but not removed

`apps/ui/src/lib/command/released.ts:1`, `apps/ui/src/lib/command/catalogue.test.ts:71` — every
released id must be in `CATALOGUE` or `RENAMED`, and `RENAMED` must point at a command that exists. A
command dropped outright has neither. The only ways past the test are deleting the id from `RELEASED`,
against its own comment, or naming an unrelated command as its successor, which would then inherit the
chosen key. A way to mark an id as gone would settle it.

---

## Minor

### 5. The question on a row is not modal to the dispatcher

`apps/ui/src/components/settings/keys/KeyRow.svelte:149` — `actions.md` says a question asked in place,
which holds the focus as a dialog does, is one too. This one takes the focus but is a `role="group"`
without `aria-modal`, so `dispatch` does not see it, and a frame command with a one-character key still
fires while it is up. Either the spec names this exception or the question holds the press.

### 6. Redo is not among the editing keys

`apps/ui/src/lib/command/pressed.ts:32` — `mod+z` is refused as undo, with shift as redo, but `mod+y`,
redo on Windows and Linux, is accepted. On the command palette it takes redo from every field.
`settings.md` lists the same five letters, so the spec changes with it.

---

## Non-issues

- **Reset all sends one request per command** — a change names one command by decision. A failure
  partway leaves the rest changed, and Reset all can be pressed again to finish, unlike 1.
- **Reset all leaves ids this shell does not know** — intended, and tested: a newer shell may own them.
- **`JSON.parse(row.value) as PoolSettingValue` is unchecked** — the column has a `json_valid` check
  and core validates every write.
- **The keys fall back to defaults when unread**, where every other pool setting reads as off — decided
  in ADR 89.
- **An older shell draws `keys` as a yes or no row** in Pool settings until it reloads — the plan names
  it. Pressing it is refused with a 422 and nothing is written.
- **The migration rebuilds `pool_settings`** — nothing references the table, and the three stored states
  of `unfurl` are tested.
- **`chordFor` is called outside an effect by the dispatcher** — `createSubscriber` does nothing there,
  and the value is read fresh from the client.
