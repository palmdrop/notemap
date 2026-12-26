# @notemap/destination-fs

A **destination** that is a folder on disk — a vault, a notes directory, a synced folder. It
renders a delivery as CommonMark with YAML frontmatter and writes the assets beside the note, or
places a capture's assets in a folder with no note at all.

## The capabilities

`create-or-append` takes one `path` and decides at delivery: a note that is there is appended to,
and one that is not is created. A path ending in `/` names a folder, and the note's name is derived.
A derived name is never appended to: where it is taken, the note goes under the first free
`name-1`, `name-2`, …, passing over a folder of that name, and a name taken between the read and the
write moves the walk on. On a retry, a note holding exactly what this delivery would write as a new
note is its own earlier attempt, and nothing is written; on a first attempt it is another capture
saying the same words, and is passed over.

`create` targets `{ directory, filename? }`.

`directory` is required and may be empty, which names the root itself. `filename` is optional
because a person filing one item often wants to name the note and a person clearing a queue does
not — so the adapter derives one when it is absent. The derivation is **weak, and knowingly**: the
domain has no title, so it is the first line of the longest string the payload carries, as a
lower-case slug cut at a word within 40 characters, and the item id when there is no prose at all.
That is serviceable for text and ugly for everything else. Under `create` a taken derived name is
refused.

A filename that is given is used as written, resolved under `directory`. Nothing is appended to it:
a name with no extension gets no `.md`, because guessing at somebody's file naming is the kind of
help nobody asked for.

`append` targets `{ path, heading?, at? }`.

With `at` absent or `last`, the fragment lands at the end of the named heading's section, or at the
end of the file when no heading is named. With `first`, it lands straight under the heading, or at
the top of the file below its frontmatter. A `list-item` or `task` going first under a heading
opens the section's first list of its sort instead, below the prose that introduces it, unless a
deeper heading comes first. **A heading that is not there is written**, and so is the file: the motivating
case is a daily note whose sections appear as things are filed into them. A `list-item` or `task`
fragment joins a tight list it lands beside without a blank line, so the list stays tight, and
takes that list's bullet where it is `*` or `+`. The output records the bullet it went in with.

`heading` can be browsed given `path`: the answer is the note's headings, each distinct one once,
labelled with its `#`s, valued with exactly the text the splice matches on. A note that is not
there yet, or a path naming a folder, offers none.

An appended fragment carries **no frontmatter** — it is going into somebody else's file, which has
its own. A file this adapter creates because it was missing gets the frontmatter, since the whole
file is then ours.

`place-assets` targets `{ directory }`, and writes every asset the capture references into it
with no note. A capture referencing none is refused. Each asset lands under the name it was
uploaded with, with no digest in it: a file nobody links to is read by its name. Where that name
holds different bytes the next is tried, `paper-1.pdf`, `paper-2.pdf`, and where it holds the same
bytes the asset has already landed. A file landing between the walk and the write is never
written over; that attempt is unreachable and retried, and the retry walks past it. A preview
reads no file, taking one of the same size for the same bytes. The pointer is the folder.

Whether a note has frontmatter is the `frontmatter` setting — `full` or `none`, unset meaning none — which
each capability takes as an argument of the same name to override for one delivery. A note written
without it carries no id and no `derived_from`, so nothing traces it back but the routing record.

## Looking for a delivery

`locate` stats what a record's pointer names, inside the root and never past it. A file that is
there is `present` and one that is not is `absent`, whether the delivery made the file or added
to it. That is the whole of the answer: a file still there may have been emptied or rewritten
since, and nothing here reads it to find out. A pointer naming a folder, which is what placing
assets leaves, is `unknown`, since the folder being there says nothing about what was placed in it.

## What it will not do

- **Nothing escapes the root.** A target is resolved and compared against the root's real path,
  rather than inspected for `..`; and the deepest part of the path that exists is read back through
  the filesystem, so a symlink pointing out is caught as well. An absolute target, any arrangement
  of `..`, and a link out of the vault are all refused.
- **Nothing is overwritten.** A note whose name is taken is refused before any asset is written, and
  so is its preview. One taken between the look and the write is caught by the kernel's `EEXIST`,
  so two creates racing leave one note and one refusal.
  That is this kind's promise and not `create`'s: the capability says a new thing rather than an
  addition to one, and a kind whose protocol offers no conditional create cannot promise more. An
  asset beside a note carries its content's digest in its name, so a name that is taken holds these
  bytes already. An asset placed alone walks `name-1`, `name-2`, and so on past a name holding
  different bytes, keeping the extension. Either way a retry lands on the copy it wrote and never
  beside it. A file is created
  with `link` rather than `rename` precisely because `link` refuses an existing name where `rename`
  replaces it silently.
- **A partial file is never visible.** Everything is written to a temporary file in the target's own
  directory, synced, and then linked or renamed into place.
- **A symlink is never replaced.** Appending resolves the target first, so a note that is a link
  into a dated folder gets the fragment in the real file and stays a link. One pointing out of the
  root is refused before any of that.
- **The root is never created.** A root that is not there is reported as unreachable, so the
  delivery is retried rather than a folder being conjured where somebody's vault was meant to be.

## Refused, or unreachable

The distinction decides whether a delivery is retried, so it is not about severity:

| What happened | Reported as | Because |
|---|---|---|
| The root is missing, unreadable or unwritable | `unreachable` | An unmounted drive comes back |
| The disk is full, or the filesystem is read-only | `unreachable` | Same shape of problem |
| The target escapes the root | `rejected` | No later attempt makes it legal |
| The file is already there | `rejected` | It will be there next time too |
| A folder is where the file would go | `rejected` | Likewise, and looked for before anything is written |
| An appended note was written by somebody else during each of four tries | `unreachable` | The next attempt reads it again |
| The target is not the shape the capability declared | `rejected` | Likewise |
| A renderer threw | `rejected` | It will throw identically |

A permission error is reported as unreachable although a permission bit does not fix itself. The
asymmetry decides it: wrongly retrying one is bounded by `maxAttempts` and ends up abandoned in
front of a person, which is where it was going anyway, while wrongly abandoning an unmounted vault
throws away a decision somebody made.

## One writer per file, and who is outside that promise

Appending reads the file, inserts, and writes it back. The file is parsed as Markdown to find a
section, so a `#` inside a fenced code block is not a heading, and the fragment is spliced into the
original text rather than written back from the parse.

**A note that changed after it was read is not replaced.** The write compares the file's
modification time and size with what they were at the read, and where either differs the note is
read again and the fragment inserted into it as it now is, up to four times, after which the
delivery is `unreachable` and retried. A note that appeared after an append found none is treated
the same way. What gets past: an edit landing between that check and the
rename, an edit that keeps the size on a filesystem whose timestamps are too coarse to tell, and an
editor's unsaved buffer, which overwrites whatever landed when it is next saved. Route into a file
you are editing and you may still lose the fragment that way.

Creating a file is not exposed to this. A file that is already there is refused, not touched.

## Rendering

The note itself — the renderers, the frontmatter, the derived filename, section insertion and the
naming — is [`@notemap/output-markdown`](../../output-markdown/README.md), so that a vault reached
over WebDAV gets the same note as one on disk. What is left here is what is genuinely about a
filesystem: containment against a real root through symlinks, and the temporary-then-`link`
placement.

Renderers are wired by the host, by payload type, and reach this adapter through its config.
