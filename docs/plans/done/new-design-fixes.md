# Fixes after the phone-first rebuild

**Date**: 2026-11-30
**Status**: Done
**Spec**: `docs/specs/shell.md`
**Closed**: 2026-12-21

---

## Goal

Every item under "misc new design fixes" in `docs/todo.md` is fixed, or rejected with a reason, and
`shell.md` describes what shipped. The entry then comes out of the todo.

---

## Decided (2026-11-30)

1. **No gesture library.** A small pure classifier in `lib/`, unit-tested without a DOM.
2. **An unfurl with no picture, or one whose picture fails, draws a placeholder in the picture's
   square**: the link icon on the tag grey, so it reads as "no picture" rather than empty space.
   Every unfurl has the same shape.
3. **Splash, Android: background only.** Chrome draws the name in the system font and nothing
   changes that. `background_color` becomes the icon's `#e9e6df`. The manifest has no dark variant,
   so a dark-theme phone gets a beige splash too. That is accepted.
4. **Search is boxed at every width**, overriding the mobile mock's underline.
5. **Manual:** the selected (held) row shows `Manual`, as shell.md already promises. An unselected
   row leaves at once, as it does now, with the status line as its trace.
6. **Copy is the only missing option.** It comes back as a hover box when wide, on queue and feed
   rows. On a phone it stays in the item's ⋯ menu and under `c`.
7. **Two routing tags:** each open window gets its own line on the row, so a second route is
   visible while the first is still counting down.

---

## Tasks

### Phase 0

- [x] Branch `agent/new-design-fixes`. _(2026-11-30)_

### Phase 1: small visual fixes

No dependencies. Each fix stands alone.

- [x] **Status line `routed` + destination run together.** `components/status/Message.svelte`
  writes `{notice.what}{#if …}<b>`. Svelte drops the whitespace at the start of a block, so the
  text reads `routedVault`. Put a real space between the two, the same way `Entry.svelte` (the
  panel) already gets one. Check the `about:` branch for the same problem.
- [x] **Filter panel tags go bold on hover.** `FilterPanel.svelte` hands `Walked` an `onhover`
  that moves the walk, and `Walked` draws the walked row `font-semibold`. Drop `onhover` in the
  filter panel so the pointer no longer moves the walk. Then draw the keyboard walk on a chip as
  an outline, never in bold. A chip changes only when it is pressed. The composer's `TagSet`
  keeps its bold walk, since a line drives that one. *Changed in review:* the outline shows
  whenever the line holds a word, not only under `modality.keys`, because `⏎` takes that chip
  from a phone's keyboard as well.
- [x] **Long template paths overlap the trigger tag.** `LinkRow`'s line is `block` with no
  truncation, so an unbroken path overflows into the aside. Cut the line to one row and keep its
  end ("…/deep/todo.md in Vault"). *Built as* `folderCut` in `lib/cut.ts` rather than
  `endKept`: it cuts at the last folder, so the file name stays whole, and `LinkRow` is handed
  the place apart from the rest of the line, so a destination named with a `/` is never cut. The
  aside must not shrink. Check `Template.svelte`'s `dd` for the
  same overflow at its narrowest.
- [x] **A swipe left shows the route icon with no word.** Label it `Route`, stacked icon over word
  like the shelf's buttons, and keep it pinned to the right edge as the row slides.
- [x] **Search on a phone** (decision 4): boxed at every width. The `boxed` prop is gone. _(2026-11-30)_
- [x] **`load more` centred.** `More.svelte` lays out `n shown` and the box `justify-between`.
  Centre the box, and put the count under it, muted.
- [x] Update shell.md: swipe-left label, search box on a phone, filter-panel walk mark.
- [x] Commit.

**Verify:** `pnpm -r --no-sort --silent test`, typecheck, lint. Component tests:
`Message` renders `routed Vault` with the space; a filter chip's class does not change on
`mouseenter`; a `LinkRow` with a 200-character path keeps the line on one row and its aside in
place. Then stage and check each fix on a phone and when wide.

### Phase 2: a list's first read draws a skeleton, never `load more`

No dependencies.

- [x] Before the pool's first answer, the client's page reads `loading: false, exhausted: false,
  answered: false` with no rows. In `Feed.svelte` and `Queue.svelte`, `footed` is true in that
  state, and `More` is not `loading`, so it draws `Load more`. Its `IntersectionObserver` then
  fires `onmore` into a read that has not started. Change both so that a page with no rows that
  has not been answered draws the skeleton, whether or not `loading` is set yet. `load more` is
  then offered only after an answer.
- [x] Check whether that early `onmore` started a second read. Moot: the foot is no longer
  mounted before the answer, and `register.test.ts` holds that it asks for nothing then. Two
  tests in Feed and Queue only passed through the bug, finding `Load more` before the answer;
  they now serve a page with more. _(2026-11-30)_
- [-] Update shell.md's `load more` bullet. _(dropped — shell.md already says a list read cold draws no `load more`; the code now agrees)_
- [x] Commit.

**Verify:** Feed and Queue tests: a client that has not answered draws the skeleton and no `Load
more`, and `loadFeed`/`loadQueue` are not called from the foot. Then reload the queue on stage with
a throttled network.

### Phase 3: what a row says

No dependencies.

- [x] **Manual on a held row** (decision 5): the held queue row draws its routing line, which
  says `✓ Manual`, as shell.md says it does. `became()` is left alone: on the feed the routing
  line already says Manual, and a state word as well would say it twice. _(2026-11-30)_ Test both through `Row`, and through `Queue` with a selected row
  marked manual.
- [x] **Two trigger tags fired on one item show one window.** `Queue.svelte:564` and
  `Item.svelte:154` take `firings.open.find(...)`, so they hand on the first firing only. Pass
  every open firing for the item, and draw one `Windowed` for each, oldest first, each with its
  own Cancel. `inWindow` already keys rows by item, so it should need no change. Check that it
  does not draw the row twice.
- [x] **Copy on hover** (decision 6): a `copy` Box in the wide hover aside of queue and feed rows,
  running the same command `c` runs, shown only where `copyable()`. The queue's aside widens
  from `w-52` to `w-64` to hold four boxes; the feed's holds one (`w-11`). _(2026-11-30)_
- [x] Update shell.md: several windows on one row, copy among the hover boxes.
- [x] Commit.

**Verify:** tests for the three. On stage, tag one item with two `route/` tags and see two windows,
each cancellable on its own.

### Phase 4: a scroll never moves a row; a flick swipes

No dependencies. Decision 1 shapes it.

Swiping left and right both stay. The change is deciding, at the start of each touch, whether it
is a **swipe** (sideways) or a **scroll** (up and down). Once a touch is read as a scroll, the row
stays still for the rest of that touch. Today any sideways drift during a scroll moves the row
until the browser cancels the pointer, which is the jitter.

- [x] A pure classifier in `lib/`, taking pointer samples `(x, y, t)` and answering: undecided,
  swipe or scroll. Nothing moves until the finger has travelled about 10px. A touch counts as a
  swipe only if its sideways travel is clearly larger than its vertical travel at that point
  (start near 2:1). Otherwise it is a scroll, and the answer holds until the finger lifts.
  *Changed in review:* 1:1, the browser's own split under `touch-pan-y`. At 2:1 a touch between
  about 27° and 45° moved neither the row nor the list.
- [x] Flick on release: speed in the swipe's direction over the last ~100ms of samples. A flick
  commits only when all of these hold, so a sloppy scroll never triggers one: the touch was
  already read as a swipe, the speed is over a deliberately high threshold (start near 0.6px/ms),
  the finger has travelled at least ~30px, and the release was not a reversal. A flick commits the
  same action a full drag would.
- [x] `Row.svelte` takes its drag through the classifier. A swipe left opens the route; a swipe
  right on the queue opens the shelf; a swipe or flick left on an open row puts it back. The edge
  exclusion and hold-to-select still apply.
- [x] Update shell.md's swipe paragraphs: the swipe/scroll split and the flick.
- [x] Tests fire pointer events back to back, which reads as a finger faster than any, so a
  test's gesture now goes through `drag` in `testing/dom.ts`, which stamps each event 300ms
  after the last unless told otherwise, on its own clock, faking none. _(2026-11-30)_
- [x] Commit.

**Verify:** unit tests on the classifier. A mostly vertical move with some sideways drift reads as
a scroll and stays one. A short, fast, straight sideways move commits. A fast move under 30px does
not, and neither does a slow short one. Existing `Row` swipe tests stay green. Then on a phone:
scroll the queue fast and diagonally and see no row move; flick both ways to open.

### Phase 5: unfurls that keep their shape

No dependencies. Decision 2 shapes it.

- [x] **Every mount starts in `asking`, even for an answer already held.** `unfurled()` hands
  back a promise, so a row drawn again paints `asking` for one frame and then the answer. Keep
  resolved answers in `lib/unfurls.ts` next to the promises, so the component can start from the
  held answer when there is one.
- [x] **`asking` and `read` differ in height.** Asking is host plus mark; read is title,
  description and site, with a 48px square. Give the block one fixed height for both states, the
  "four lines" its comment promises, and lay `asking` out in the same slots, with the square
  drawn.
- [x] **No picture, or one that fails.** `revealed` sets `data-failed` and nothing reads it, so
  the slot stays empty. The square is now always drawn with a link mark in it, and a picture
  fades in over the mark; one that fails never fades in, so the mark shows. shell.md already
  promised the square in every state (2026-09-25); the code drew it only when a picture was
  offered. _(2026-11-30)_
- [x] Update shell.md's unfurl line.
- [x] Commit.

**Verify:** Unfurl tests: a held answer renders `read` on first paint; `asking` and `read` blocks
report the same class-driven height; a failed image shows the placeholder. On stage, scroll a feed
of links back and forth and watch for anything moving.

### Phase 6: the item page scrolls when it has nothing to scroll

No dependencies. **The cause is unknown.** Diagnose this phase before fixing anything in it. It
happens at phone width only, not when wide.

- [x] Measured 2026-11-30, headless Chromium over CDP with phone emulation (390×844 and
  360×640, touch, DPR 3), a local daemon built from this branch and seeded: **not reproduced.**
  Loaded directly and opened from the queue by tap-tap, the item page's `scrollHeight` equals
  `innerHeight`, `scrollWidth` equals `innerWidth`, and no element reaches past either edge, for
  every seeded item including the one with a picture. What emulation does not have: a real
  browser's collapsing URL bar (`dvh` changing as it shows and hides), the installed app's
  standalone window, the system font size, a real keyboard. Needs the developer: which of a
  browser tab or the installed app, how far it scrolls, and ideally a remote-debugging look from
  the phone.
- [-] (was) Measure on stage at phone width: on a short note, compare
  `document.scrollingElement.scrollHeight` with `innerHeight`, and find which box overflows.
  Suspects, none confirmed: the item's `h-28` spacer for the fixed `ItemBar` *and* the sheet's
  `pb-24` (`clears`, there for the phone's `+`) both leaving foot room, inside a `min-h-dvh` pane;
  the phone header or `Strip` being taller than the wide one; the safe-area padding. Whatever it
  is, it has to be something that applies only below `wide`, so diff the item page's boxes
  between the two widths first. `vh` itself is ruled out: the frame uses `dvh` throughout.
- [-] Fix whatever the measurement shows. The item page probably wants one foot allowance, not
  two.
- [-] Commit. _(closed 2026-12-21: not reproduced in emulation, so moved to `docs/todo.md` until it is seen on a phone)_

**Verify:** on stage at phone and wide sizes, a one-line note does not scroll; a long one still
scrolls to its last line clear of the bar.

### Phase 7: the installed app's splash

No dependencies. Decision 3 shapes it.

- [x] `manifest.webmanifest`: set `background_color` to `#e9e6df`, the icon's own grey. Leave
  `theme_color` alone: it tints the browser chrome, not the splash.
- [x] Say in shell.md (installable shell) that the splash's name is drawn in the system font.
- [x] Commit.

**Verify:** reinstall the PWA on Android, cold start it, and check that the background and the
icon tile match.

---

## Unknowns

- **Flick threshold and axis slop.** These are guesses until they are tried on a phone. Fallback:
  constants in one place, tuned on stage.
- **Item-page overflow cause.** See phase 6. If the measurement points at the layout shared by
  every page and not the item page, the fix grows to cover settings and the record page too.
  Check those before committing.
- **The early `onmore`.** It may already be harmless if the client drops a load while one is
  pending. Phase 2 fixes what is drawn either way.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The splash and the item-page overflow can only be seen on a device or on stage; say so in the
commit rather than adding a test that asserts a class name.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.
