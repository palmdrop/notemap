# 80. A capture becomes a bookmark per link and per file, and the words are a best guess

**Date**: 2026-12-09
**Status**: Accepted, amended the same day after review (see the end). Follows [ADR 59](0059-one-block-per-file-and-a-multi-block-delivery-names-its-channel.md)
for files; departs from it for links and for where the words go.
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

The Karakeep kind first made one bookmark per capture: a link where the capture opened with one,
text otherwise, and attachments refused. A capture often holds several links, and files beside them.
A Karakeep bookmark holds one link or one file, the same way an are.na block holds one thing. What
does such a capture become, and where do its words go?

---

## Decision drivers

- **A bookmark holds one thing.** Several links and files are several bookmarks, as they would be
  if a person saved them by hand.
- **Links are what this kind is mostly for**, so a link should not stop being a link because there
  is prose above it.
- **The words have no right answer.** A person writing `two reads`, then two links, means something
  the text does not say. Whatever is guessed can be moved in Karakeep.
- **A URL in a sentence is part of the sentence**, which is the line `leadingLink` already draws.

---

## Considered options

1. **Every line that is one URL is a link bookmark.** Words under a link line are its note, words
   above the first link are the first link's, and with no link the words go to the first file or
   become text.
2. **Every URL anywhere is a link bookmark**, the whole text the first one's note.
3. **Link lines as in 1, every word on the first bookmark.**

---

## Decision outcome

Chosen: **option 1**. Files follow the links, one bookmark per image or PDF in slot order, wordless
unless there is no link. A file Karakeep cannot hold is left out and named in the delivery's note. A
capture of nothing but such files is refused. Every bookmark goes into the list and takes the tags.

One delivery still answers one outcome. The pointer is the first bookmark and the `url` follows it.
Where there were several, every bookmark's id rides beside the pointer as `pointers`, so `locate`
can count them. A later bookmark refused after earlier ones landed is `delivered`, its note naming
what did not go, as on the arena kind.

### Consequences

- **Good** — a capture of links is a set of links in Karakeep, each with the words written about it.
- **Good** — a retry finds every link it already made, so only files and text are made twice.
- **Bad** — a capture whose words were about the whole set puts them on the first link only.
  Accepted: the person moves them.
- **Neutral** — a capture with prose above a single link is now a link bookmark with that prose as
  its note, where before it was a text bookmark.

---

## Amendment, 2026-12-09

Review found the rule looser than the words, and four things are now settled:

- **A link line** is a bare URL, a URL in angle brackets, or a markdown link `[text](url)`, the whole
  of a line, with `http://` or `https://`. A markdown link's text leads that link's words. A bare
  URL leaves the punctuation a sentence puts after it (`.`, `,`, `!`, and a `)` it did not open). A
  line break is `\n` or `\r\n`. This is the same judgement `leadingLink` makes for the are.na kind.
- **One link named twice**, or in two spellings Karakeep reads as one, is one bookmark, each line's
  words a block of its note.
- **A file's bookmark is what Karakeep found the bytes to be**, not what it was attached as.
- **A refusal of one bookmark does not stop the rest.** Every bookmark is tried, and the note names
  each that did not go. Most refusals here are about one file — too large, not what it claimed.

## More information

[Plan](../plans/done/karakeep-destination.md). Revisit if captures turn up whose words are routinely
misplaced by the rule.
