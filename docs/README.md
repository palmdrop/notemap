# notemap docs

notemap captures anything worth keeping into one pool, enriches it without altering it, and
routes it out to wherever it actually lives. It is a conveyor belt, not an archive: items are
supposed to leave.

## Current

| | |
|---|---|
| [../CONTEXT.md](../CONTEXT.md) | The glossary. Use these words; avoid the listed alternatives. |
| [specs/](specs/) | What different feature sets is and does, in observable terms. |
| [adr/](adr/) | The decisions, and why. Read one before re-opening its question — then re-open it if you have the better argument. |
| [standards.md](standards.md) | Principles, formats and the interop contract. |
| [running.md](running.md) | Deploying and operating it: the container, the proxy, the volume, destinations. |
| [plans/](plans/), [reviews/](reviews/) | Implementation plans and code reviews, as they happen. Closed ones are in each folder's `done/`. |

All of it is written in decided language and none of it is closed; see
[AGENTS.md](../AGENTS.md#how-settled-any-of-this-is) for how to disagree with it.

## Background

[exploration/](exploration/README.md) is the design phase that produced the above: the flows
notemap grew out of, the prior-art survey, the try-existing-tools-first plan, and the vision
docs the model was derived from. Kept because the ADRs cite it as rationale — but it is
**frozen**, and where it disagrees with an ADR, the ADR wins. Amendments made after a decision
are marked inline and dated.
