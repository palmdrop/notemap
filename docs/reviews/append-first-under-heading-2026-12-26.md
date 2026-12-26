# Review: Append first under a heading (PR #186)

**Date**: 2026-12-26
**Status**: Done
**Scope**: `git diff origin/HEAD...HEAD` on `agent/append-first-under-heading`
**Plan**: `docs/plans/done/append-first-under-heading.md`
**Spec**: `docs/specs/core.md`, `docs/specs/shell/routing.md`, `docs/specs/http-v1.md`

---

## Overall

The branch does what the plan set out to do. `insertUnder` places first and last as `core.md`
describes, `at` reaches both folder kinds and the preview, `remembered` gains `given`, and the
route page draws the toggle and starts on what it read. All three specs describe what landed, and
`todo.md` is narrowed. The one real defect is in the starting value. The read skips every record
that carries no `at`, and a record without `at` means `last`. So a fresh route can start on a stale
`first`, even though the last delivery into that note and heading went last. The output-markdown,
store-sqlite, destination-folder and `Process.place` UI tests pass. `pnpm check` and
`pnpm test:stack` were not run for this review.

---

## Bugs

### 1. The starting value ignores every append that carried no `at`

`packages/adapters/store-sqlite/src/routing/remembered.ts:47` filters on
`json_extract(r.arguments, '$."at"') IS NOT NULL`, which is right for a field like `path`, where
absence means nothing was chosen. For `at`, absence is a choice: `core.md` says "`last` is the
default, and what a record without the argument means". Nothing writes the default into a stored
record, because `createAjvSchemaValidator()` runs without `useDefaults`. Many routes carry no `at`:

- every record from before this branch;
- a CLI route without `-a …at=`;
- a template saved with `at` left on its implied value (the template form stores nothing for it);
- a UI route committed before the 250 ms settle in `decision.svelte.ts` has asked.

```
todo.md#Todo: one UI route with at=first, then ten template or CLI routes with no `at`
  → /remembered?field=at&given[path]=todo.md&given[heading]=Todo answers only "first"
  → latest() picks "first"
  → the next route of one's own starts on first, though the last ten went last
```

`shell/routing.md` promises the route "starts where the last one into the same note and heading
went". No test catches this. The daemon test routes `at: "last"` explicitly, and the store test
only covers records that hold the field.

Fix: the read has to see a record without `at` as `last`. One way: `remembered` can be asked to
count a record lacking the field under an empty value (the same `IFNULL(…, '')` that `given`
already uses), and the UI reads `''` as the field's `preset`. Another: write the schema's defaults
into a route's arguments when it is recorded. That only touches new records, but it changes what a
record holds, which is a bigger decision and yours to make.

---

## Design

### 2. The starting value is asked per capability

`apps/ui/src/components/process/decision.svelte.ts:211` asks `remembered` with the capability
held. So an `append` into `todo.md#Todo` tells nothing to a `create-or-append` into the same note,
and the other way round. Both kinds publish `at` with the same meaning, and the plan's rule is "the
last delivery to that note and heading", whichever capability made it. Either the read covers both
capabilities that take `at`, or the spec says that the starting value is per capability.

### 3. `given` matches exactly, but the delivery matches headings without case

`insertUnder` finds the heading through `headingKey`, which lowercases. `given[heading]` compares
the stored value exactly. Routes to `todo` and to `Todo` land in the same section but are
remembered as two places. The same goes for any spelling of `path` that resolves to the same file.
This is rare from the UI, which offers the note's own headings, and more likely from the CLI.

---

## Minor

### 4. First rewrites the spacing in front of what it lands before

`packages/output-markdown/src/sections.ts:145`: `before` is trimmed and joined with `\n\n`
whatever separator was there.

```
"## A\nIntro:\n- x\n- y\n"  first "- new" → "## A\nIntro:\n\n- new\n- x\n- y\n"
"## A\n- x\n- y\n"          first "- new" → "## A\n\n- new\n- x\n- y\n"
```

Both render the same. Still, `core.md` says "Nothing else in the note is rewritten", and here a line
that was not touched gains a blank line above it. Either keep the separator the note had, or drop
the claim from the spec.

### 5. CRLF frontmatter gets an extra blank line

`sections.ts:33`: the gap regex `/^\n*/` does not match `\r\n`. So
`"---\r\ntitle: x\r\n---\r\n\r\n- a\r\n"` with first and no heading becomes
`"---\r\ntitle: x\r\n---\r\n\r\n\n- new\n- a\r\n"`, which leaves two blank lines under the
frontmatter. The `FRONTMATTER` regex right above it does handle `\r\n`. The rest of the splice
writes `\n` anyway, so this only matters for notes saved with CRLF.

### 6. Any argument named `at` disappears from both steps

`decision.svelte.ts:382` (`isHow`) and `:475` (`placeFields`) drop `at` by name in every case.
`firstOrLast` only takes it up when its enum holds `first` and `last`, and only where `heading` is
drawn. If a kind ever published an `at` of another shape, it would be drawn nowhere and routed on
its default without anyone seeing it. No kind does today. Tying both exclusions to the same
condition `firstOrLast` uses would close this.

### 7. Comments that narrate the change

In `packages/output-markdown/src/capabilities.ts`, `FIRST_OR_LAST_ARGUMENT` says "a template or
record from before this lands where it always did", and `firstOrLastOf` says "where every append
landed before this". Both describe the change's history, not the code. AGENTS.md asks for comments
that stand on their own. "Absent is `last`" is the part worth keeping.

---

## Non-issues

- **First with no heading lands above an `# H1` title.** That is the plan's decision ("the top of
  the note, after its frontmatter"), and `core.md` says the same.
- **A choice made by hand survives a change of note or heading.** `shell/routing.md` says pressing
  either side settles it for that route.
- **A commit inside the 250 ms settle sends no `at`.** Until the answer comes, the toggle shows
  the implied `last`, and the delivery lands last, so what was shown is what happened. Such a record
  still feeds #1.
- **Ordered lists with a different delimiter (`1.` against `1)`) are joined as one.** This lives in
  the `joining` that last already used, so it predates this branch.
- **A `---` … `---` pair opening a note is read as frontmatter, whatever is between them.** That
  matches how note apps read the top of a file, and the case of a fence with no closing one is
  tested.
- **The statement parameters in `remembered.ts` are now typed as `(string | number)[]`.** The number
  of `given` pairs varies, so a fixed tuple no longer fits.

---

## Outcomes

1. **Fixed in `159e7844`.** For each capability, the route page also asks `remembered` for `path`
   given `at` empty. That finds the latest record holding no `at`, and it counts as the schema's
   default. Nothing changed in `/v1` or in stored records. Tested in `Process.place.test.ts`.
2. **Fixed in `159e7844`.** The read covers every capability on the destination that publishes `at`.
   `shell/routing.md` says so.
3. **Left.** `given` is generic and can't know that a markdown heading compares without case. The UI
   offers the note's own headings, so a mismatch takes a hand-typed or CLI heading. Folding would
   mean the store knowing a field's comparison.
4. **Fixed in `159e7844`.** First keeps the separator the note had above the block it lands before.
5. **Fixed in `159e7844`**, by #4's change. With the separator kept verbatim, the `\r\n` is no
   longer dropped, and a test covers it.
6. **Fixed in `159e7844`.** Both exclusions and `firstOrLast` use one `isFirstOrLast` test, so an
   `at` of another shape is drawn as any field is.
7. **Fixed in `159e7844`.**

