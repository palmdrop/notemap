# Append first under a heading

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/core.md`, `docs/specs/shell/routing.md`, `docs/specs/http-v1.md`
**Closed**: 2026-12-26

---

## Goal

An append to a markdown note can land first or last: under the heading you picked, or in the
whole note when there is none. You choose on the route, a template saves the choice, and a fresh
route starts on whatever you last used for that note and heading.

---

## Decided

- **The choice is an argument** of `append` and `create-or-append`, beside `heading`, defaulting
  to last. A template saves it like any argument, so the CLI's `-a todo.at=first` works with
  nothing added.
- **First with no heading** goes to the top of the note, after its frontmatter.
- **First under a heading**: a list item or task joins the section's first list of the same kind
  as its first item, after any prose that opens the section. Anything else goes straight under
  the heading line. This mirrors how last joins the list that ends a section.
- **A heading the note doesn't have** is made at the end of the note, as today, so first and last
  land in the same spot.
- **The starting value** on a route without a template is whatever the last delivery to that note
  and heading used, otherwise last.
- **The route page** draws the choice as a small first/last toggle beside the heading field.

---

## To design with the developer

- **The argument's name and values.** Candidate: `at`, `first` or `last`.
- **The read behind the starting value.** `remembered` answers one field on one destination.
  This needs the value of `at` from the latest record whose `path` and `heading` match. Either
  `remembered` takes the other fields as a condition, the way `x-notemap-candidates-given` does
  for headings, or it gets a read of its own.

---

## Tasks

### Phase 0: branch

- [x] Branch `agent/append-first-under-heading`

### Phase 1: placing first (no dependencies)

- [x] `insertUnder` in `output-markdown/src/sections.ts` takes first or last. First under a
      heading follows the rule above. First with no heading goes after the note's frontmatter.
- [x] `sections.test.ts`: first and last under a heading with a list, with prose before a list,
      with a list of the other kind, with subheadings, with no heading, with and without
      frontmatter, and in a note that doesn't exist yet.
- [x] Commit

Verify: `pnpm --filter @notemap/output-markdown test`; mutation run over `sections.ts`.

### Phase 2: the argument (depends on 1)

- [x] The argument in `output-markdown/src/capabilities.ts`, on both capabilities that take a
      heading. A template or record stored without it reads as last, so no stored data changes.
- [x] `destination-folder`'s `targets.ts` and `delivering/notes.ts` pass it through, and the
      preview with them.
- [x] The contract suite in `destination-folder` covers it for both fs and WebDAV.
- [x] Commit

Verify: `pnpm check`; `pnpm test:stack`, since the capability's schema crosses `/v1`.

### Phase 3: the starting value (depends on 2)

- [x] The read chosen above, in core, the store and `/v1`, and the client. Taken: `remembered`
      gains `given`, an empty value matching a record without that argument.
- [x] Commit

Verify: `pnpm --filter @notemap/core test`, `pnpm --filter @notemap/store-sqlite test`.

### Phase 4: the toggle (depends on 2; 3 for its starting value)

- [x] The route page draws the argument as a first/last toggle beside the heading field, and the
      template form offers it.
- [x] It starts on the remembered value once a note and heading are picked, and doesn't override
      a value you set by hand.
- [x] Commit

Verify: `pnpm --filter ui test`; on the stage, route a task first under a heading in the fs and
WebDAV destinations, and route again to see it start on first.

### Phase 5: docs

- [x] No spec says today where an append lands under a heading (the task-conversion plan and ADR
      61 do). `core.md` gains it, both first and last. `shell/routing.md` gets the toggle,
      `http-v1.md` the argument. Narrow the item in `docs/todo.md` to backups.
- [x] Commit

---

## Unknowns

- **Frontmatter in `insertUnder`.** It's given the note's whole text, and `fromMarkdown` isn't
  told about frontmatter, so `---` blocks may parse as a thematic break and a setext heading. If
  last already gets away with this, first can't: the top of the note has to skip the frontmatter.
  Fallback: split the frontmatter off before parsing, once, for both first and last.
  **Resolved**: a one-key frontmatter did parse as a heading, and the heading browse offered it.
  `splitFrontmatter` now runs before both the splice and the browse.
- **Whether the generic schema form can put a field beside another.** If not, the toggle is the
  route page's own control for this argument, and the template form keeps the generic field.
  **Resolved**: it can't. The route page knows `at` by name, as it knows `path` and `heading`.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
