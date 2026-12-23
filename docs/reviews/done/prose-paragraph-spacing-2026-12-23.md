# Review: Paragraphs in a capture are spaced apart

**Date**: 2026-12-23
**Status**: Resolved
**Scope**: `apps/ui/src/styles/`, `apps/ui/src/tokens.test.ts`, `apps/ui/src/components/primitives/controls/tags/TagSet.svelte`, `apps/ui/src/components/process/Preview.svelte`, `apps/ui/src/components/primitives/text/`
**Plan**: `docs/plans/done/prose-paragraph-spacing.md`
**Spec**: `docs/specs/shell.md`

---

## Overall

The cause is right and so is the prose fix: a bare `1.35` is not a length, so the declaration was
dropped. Turning on the same ratio in `TagSet` and `Preview` did not just apply heights that had
been dead, though. It changed layout in two places. The tag line's place became shorter than the
control it holds. The `+ N lines` cue now overcounts on any note with more than one paragraph,
because the clamp turns height into lines and the new gaps are height. Both were measured on the
stage in Chromium 159. The new gate had false positives on valid Tailwind forms, and the
CSS-reading test only checked source text.

---

## Bugs

### 1. The tag line's place is shorter than the `+` it holds

`TagSet.svelte:413`: `h-line` is 20.25px. The `+ tag` button and the open entry are both
`min-h-6` (24px). Before the change the height was dropped, so the place took its content's
24px. Measured in the capture box on the stage:

```
place 20.25px, button 24px → button overflows its row by 3.75px
offer hangs from the place's bottom → panel's my-1 (4px) gap shrinks to 0.25px
```

Rows in the queue and feed did not show it, because their containers are `min-h-6`. The capture
box's container is not, so its tag row shrank by 3.75px.

Fix: the place is a tag's height, `h-6`, the same as the controls in it and the callers'
`min-h-6`. This also keeps the PR's good part. A non-addable row whose place wraps still holds the
line, so selecting the row moves nothing.

### 2. `+ N lines` counts the gaps between paragraphs as lines

`Clamp.svelte:12`: `hiddenLines` divides the height cut off by one line's height. The cut-off
part now includes a `--spacing-line` gap above every hidden block. Measured with `line-clamp-10`
over `rendered` prose:

```
12 one-line paragraphs          → 2 lines hidden, cue said "+ 4 lines"
8 lines, then 4 one-line paras  → 2 lines hidden, cue said "+ 4 lines"
```

Fix: subtract the top margin of every element laid out below the clamp before dividing. The spec
(`shell/row.md`) now says the cue counts lines of words, not the space between paragraphs.

---

## Design

### 3. The line height gate refuses valid uses, and misses hyphenated names

`tokens.test.ts:44`. Each of these sets a line height as a line height, or makes a valid length,
and the gate flagged all of them: `leading-(--text-small--line-height)`,
`leading-[var(…--line-height)]`, Tailwind's `text-small/(--text-body--line-height)`, an arbitrary
value with Tailwind's underscore-for-space (`calc(var(--text-small)_*_var(…))`), and a ratio
written before its size (`calc(var(--text-small--line-height) * var(--text-small))`).
`--text-[a-z]+` also skipped any size name containing a hyphen.

Fix: exempt `leading-` and `/` before either form, accept `_` where whitespace is accepted,
accept a ratio followed by `* var(--text-…)`, and match hyphenated size names. Every case has an
expectation in the gate's own test.

### 4. The new prose test read `utilities.css` by regex

`primitives/text/text.test.ts` took the first `& > * + *` rule from the stylesheet and compared
its `margin-top` with the string `var(--spacing-line)`. That only detects edits to the source. It
lived beside `Prose`, not beside the stylesheet it read. It also duplicated the gate, which
already refuses `margin-top: var(--text-body--line-height)`.

Fix: removed. With `utilities.css` reverted, the gate fails.

### 5. The unfurl spells out the line the token now names

`Unfurl.svelte:110` wrote `calc(var(--text-body)*var(--text-body--line-height)+…)`.

Fix: uses `var(--spacing-line)`. A new gate refuses one line of body text written out anywhere
but `tokens.css`, in either order and with either kind of space.

---

## Minor

### 6. The preview's spec and comment said five lines only "before it holds anything"

`shell/routing.md:245`, `Preview.svelte:22`. The `min-h` holds after an answer lands too: a
one-line `no preview for this destination` keeps all five lines (101.25px on the stage). Both
now say the block is never less than five lines tall.

### 7. The plan was left In progress with every task checked

Now marked Done and moved to `docs/plans/done/`.

### 8. The PR body described finding 1 as intended

It said "the tag line's place is now one line tall". Rewritten.

---

## Open questions

- **`1lh` rather than a token for "one line".** The item's own page draws words at `text-read`
  (1.125rem at 1.45, about 26.1px a line), but the gap between its paragraphs is a body line
  (20.25px). "Set apart by one line" holds in rows and not there. `margin-top: 1lh` is one line of
  whatever text it sits in, needs no token, and would serve `Preview` as `min-h-[5lh]`. Supported
  since Chromium 109, Firefox 120 and Safari 16.4. The spec says "one line of the body text", so
  the code agrees with it today. **Answered:** the gap is `1lh`, and the spec says one line of the
  text it sits in. `Preview` and `Unfurl` keep `--spacing-line`, since both hold body text.
- **The clamp's height now grows with paragraphs.** Ten one-line paragraphs draw 385px clamped,
  where they drew 203px before the gap worked. The clamp is ten lines of words, as the spec says,
  but a row of short paragraphs is now nearly twice as tall as a row of ten wrapped lines. Should a
  row's clamp be ten lines of words or ten lines of height? **Answered:** height. `Clamp` adds
  `max-h-[10lh]` to the line clamp, and `row.md` says the gaps count in the ten lines.

---

## Non-issues

- **`* + *`.** No gap above the first block or below the last, as the spec says.
- **Lists and headings take the same gap.** `li > ul` and `li > ol` are reset to `margin: 0`, and
  Tailwind's preflight zeroes nested `p`, `blockquote` and heading margins. So the only margins in
  `rendered` are the gaps, which is what the clamp's subtraction relies on.
- **`Preview`'s five lines.** 101.25px on the stage, five body lines. The block's text is body
  size.
- **`base.css`'s `line-height: var(--text-body--line-height)`.** A line height used as one. The
  gate exempts it.
- **No jsdom test for the tag line's height.** jsdom does no layout, and a test on the class name
  would only detect edits. Checked in a browser on the stage instead.

---

## Resolution

1. **Fixed.** `TagSet.svelte:413` is `h-6`.
2. **Fixed.** `Clamp.svelte:16` subtracts the margins below the clamp. Test: `text.test.ts`,
   "counts the lines cut off, not the space set between the blocks cut off with them", fails with
   the fix reverted (`+ 4 lines`). Spec: `shell/row.md:21`.
3. **Fixed.** `tokens.test.ts:44`. Each new case fails against the old pattern.
4. **Fixed.** Test removed.
5. **Fixed.** `Unfurl.svelte:110`, plus a gate at `tokens.test.ts:49` that fails with it reverted.
6. **Fixed.** `shell/routing.md:245`, `Preview.svelte:22`.
7. **Fixed.** `docs/plans/done/prose-paragraph-spacing.md`.
8. **Fixed.** PR body rewritten.
