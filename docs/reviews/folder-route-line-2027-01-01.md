# Review: A route's line leaves out first or last, and cuts only its path

**Date**: 2027-01-01
**Status**: Open
**Scope**: `git diff origin/HEAD...HEAD` on `agent/folder-route-line` (PR #204, `fc6f7e61`)
**Spec**: `docs/specs/shell/row.md`, `docs/specs/shell/settings.md`

---

## Overall

The change does what it says: with the capability described, `projects/` with `at: last` reads
`Vault projects/`, a top-folder note reads as its destination alone, and a heading or channel name
holding a `/` stays whole. No bugs. The finding to decide on is 1: a template's page no longer says
first or last anywhere. The UI suite (2250 tests), `svelte-check`
and `pnpm lint` pass. The other packages' tests, and the new tests with the fix reverted, were not run.

---

## Bugs

None.

---

## Design

### 1. A template's page no longer says whether it files first or last

`apps/ui/src/components/settings/Template.svelte:90`. The page's `place` row was the only thing there
that drew `at`, and `placeNamed` now drops it. The `taken` rows draw only arguments marked
`x-notemap-inherits`, which `at` is not. So a template that files `first` and one that files `last`
look the same until the edit form is opened. The PR body says so, but the spec only says the place
leaves it out (`settings.md:295`), and the page's list of facts (`settings.md:137`) doesn't mention
the omission.

Shape is already missing from the page in the same way. Either give `at` a fact of its own, or have
the spec say the page doesn't draw it.

---

## Minor

### 2. With no description, a heading can still be cut as if it were the path

`apps/ui/src/lib/routing/routing.ts:201`. With no reading, the first argument said is taken for the
path. That is wrong when the first one is a heading. Run against `wentTo`, a pending record with no
reading gives:

| Arguments, in order | Line |
| --- | --- |
| `heading: "To do / later"`, `at` (top folder) | `…/ later` |
| `heading: "To do / later"`, `at`, `path: "projects/a.md"` | `…/ later, projects/a.md` |

The first was already cut before this change. The second used to read `…/a.md`. `row.md:173` says
nothing but a path is cut. It takes a pending record, a destination that could not be described, and a
heading holding a `/`; the full place is still in `title`. The new tests cover a missing description
only with the path first.

### 3. A heading can come before the path

`apps/ui/src/lib/routing/routing.ts:175`. Parts follow the order of the stored arguments. A template
that fixes a heading and asks for the path with no default holds no `path` key, and core's `merged`
(`packages/core/src/pool/templates/apply.ts:251`) appends the supplied one last. The pending line
then reads `To do / later, …/a.md`, where `row.md:487` says every other field follows the path. The
order is older than this change, but the old cut hid it by dropping everything before the last `/`.
It lasts until delivery, when the pointer takes over.

### 4. `row.md` is left badly wrapped

`docs/specs/shell/row.md:171`, `:173` and `:499`. Two lines run to 132 and 181 columns where the
paragraph wraps at 100, and `description` is left alone at the start of a short line.

---

## Non-issues

- **`saysFirstOrLast` matches on a field name.** It also needs the value to be `first` or `last`, so
  a destination's own `at` holding anything else is still drawn, and a test covers that.
- **The record page still draws `at`.** `factsOf` lists it as its own fact; only the place drops it.
- **A pointer is uncut where the capability marks no path.** It is a handle the destination minted,
  so a `/` in it separates nothing.
- **`placeNamed` returns the uncut place.** Its callers, the template summaries and the route page's
  preview, drew it whole before.
- **`BatchRoute` uses `whereOf` from `looks.ts`.** It is the same composition, and it also handles a
  template with no place, which the sheet's own version would have drawn as `— in Vault`.
- **`FIRST_OR_LAST` is declared in the UI and in `output-markdown`.** The UI already had its own copy;
  this change only moves it to `vocabulary.ts`, beside `SHAPE_FIELD`.

---

## Outcomes

1. **Parked.** The brief asks for first or last to be left out of a template's summary, and a row of
   its own is the developer's call. Until then `settings.md` says the page does not draw it and the
   form holds it, in `4046e59f`.
2. **Fixed** in `4046e59f`. With no description, the path is the field named `path`, never whichever
   came first. A split path with no description is then drawn whole.
3. **Fixed** in `4046e59f`. The path is said first, whatever order the arguments were stored in.
4. **Fixed** in `4046e59f`.
