# Architecture decisions

One row per ADR. The title is the decision. **Status** is the ADR's own, shortened;
read the ADR for the clauses it qualifies. **Changed by** lists the later ADRs that amend, narrow,
extend or supersede part or all of it.

A new ADR adds its row here, and adds its number to the **Changed by** of every ADR it changes.
`pnpm lint` fails while an ADR has no row.

| # | Decision | Status | Changed by |
| --- | --- | --- | --- |
| 1 | [The pool is a database, not a folder of files](0001-pool-is-a-database.md) | Accepted | 13, 15 |
| 2 | [Core is a host-agnostic library, not a service](0002-core-is-a-host-agnostic-library.md) | Accepted |  |
| 3 | [Clients hold an outbox; pools do not replicate](0003-clients-hold-an-outbox-pools-do-not-replicate.md) | Accepted |  |
| 4 | [Purge leaves a minimal tombstone](0004-purge-leaves-a-minimal-tombstone.md) | Accepted |  |
| 5 | [TypeScript now, with a Rust port kept open](0005-typescript-now-rust-later.md) | Accepted | 77 |
| 6 | [Enrichment splits into suggestions and artifacts; accepting one writes attributed state](0006-enrichment-splits-into-suggestions-and-artifacts.md) | Accepted |  |
| 7 | [Enrichment steps declare their needs; the runner runs what is ready](0007-enrichment-steps-declare-their-needs.md) | Accepted |  |
| 8 | [Adapters are in-process, bundled, and wired by the host](0008-adapters-are-in-process-and-wired-by-the-host.md) | Accepted | 39 |
| 9 | [The API is versioned from day one, and v1 is mutable until the first real pool](0009-versioned-api-mutable-until-first-real-pool.md) | Accepted | 81 |
| 10 | [The feed and the queue sort differently](0010-feed-and-queue-sort-differently.md) | Accepted | 14, 21, 65 |
| 11 | [Only the head may be amended in place, and only before it is processed](0011-in-place-amendment-of-the-head.md) | Superseded | 21 |
| 12 | [Core keeps an append-only action log, and never derives state from it](0012-core-keeps-an-append-only-action-log.md) | Accepted | 67 |
| 13 | [An asset is a named reference to a content-addressed blob](0013-assets-are-named-references-to-content-addressed-blobs.md) | Accepted | 16 |
| 14 | [Paginated reads continue from a domain position](0014-pagination-by-domain-position.md) | Accepted | 70 |
| 15 | [The mirror record is authoritative; the markdown is a rendering](0015-the-mirror-record-is-authoritative-markdown-is-a-rendering.md) | Accepted |  |
| 16 | [The asset registry is pool state; the port carries bytes](0016-the-asset-registry-is-pool-state.md) | Accepted | 56 |
| 17 | [Delivery is asynchronous, and retried only on evidence](0017-delivery-is-asynchronous-and-retried-on-evidence.md) | Accepted | 19, 34, 37, 41, 69 |
| 18 | [A job's subject names what kind of thing it is about](0018-a-jobs-subject-names-what-it-is-about.md) | Accepted |  |
| 19 | [A destination converts, and the delivery records what went](0019-a-destination-converts-and-the-delivery-records-what-went.md) | Accepted | 33, 45, 61 |
| 20 | [Destinations are pool state; the port is per kind](0020-destinations-are-pool-state.md) | Accepted | 28, 43, 50 |
| 21 | [An item is editable until it is processed](0021-an-item-is-editable-until-it-is-processed.md) | Accepted | 53, 64 |
| 22 | [The uploader mints the asset id](0022-the-uploader-mints-the-asset-id.md) | Accepted | 56, 58 |
| 23 | [A changed pool identity drops the cache and keeps the outbox](0023-a-changed-pool-identity-drops-the-cache-and-keeps-the-outbox.md) | Accepted |  |
| 24 | [A refusal after a restart is settled from the pool, not rolled back](0024-a-refusal-after-a-restart-is-settled-from-the-pool.md) | Accepted |  |
| 25 | [Cross-folder aliases live in the `imports` field](0025-cross-folder-aliases-live-in-the-imports-field.md) | Accepted |  |
| 26 | [A destination can be asked what an argument could hold](0026-a-destination-can-be-asked-what-an-argument-could-hold.md) | Accepted | 31, 42, 44, 55, 62 |
| 27 | [The daemon authenticates, core does not, and the implementation is ours](0027-the-daemon-authenticates-and-core-does-not.md) | Accepted |  |
| 28 | [A remote destination names a credential profile, not a URL](0028-a-remote-destination-names-a-credential-profile-not-a-url.md) | Accepted | 40, 49 |
| 29 | [The action log is a surface of the shell, not a page the daemon serves](0029-the-action-log-is-a-shell-surface.md) | Accepted |  |
| 30 | [A destination can be asked whether it is really there](0030-a-destination-can-be-asked-whether-it-is-really-there.md) | Accepted |  |
| 31 | [The adapter decides create-or-append at delivery, not the composer at routing](0031-the-adapter-decides-create-or-append-at-delivery.md) | Accepted | 36, 68 |
| 32 | [A shell learns what happened by reading the log](0032-a-shell-learns-what-happened-by-reading-the-log.md) | Accepted |  |
| 33 | [A lossy delivery carries its output, and a preview is indicative](0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md) | Accepted | 45, 51 |
| 34 | [A routing template is a saved decision, and a tag applies it](0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md) | Accepted | 35, 37, 63, 64 |
| 35 | [A template's arguments are patterns, expanded when the decision is made](0035-a-templates-arguments-are-patterns-expanded-when-the-decision-is-made.md) | Accepted | 63 |
| 36 | [A folder is created, required, or established once](0036-a-folder-is-created-required-or-established-once.md) | Accepted | 55 |
| 37 | [A fired template waits, and a route that never landed gives the tag back](0037-a-fired-template-waits-and-a-route-that-never-landed-gives-the-tag-back.md) | Accepted | 54, 66, 69 |
| 38 | [`text` and `image` collapse into one payload type](0038-text-and-image-collapse-into-one-payload-type.md) | Accepted |  |
| 39 | [A relay is outside notemap and reaches `/v1` like anything else](0039-a-relay-is-outside-notemap-and-reaches-v1-like-anything-else.md) | Accepted | 64 |
| 40 | [A destination kind declares the shape of its own account](0040-a-destination-kind-declares-the-shape-of-its-own-account.md) | Accepted | 49 |
| 41 | [A delivery that cannot be confirmed may duplicate, and the kind says so](0041-a-delivery-that-cannot-be-confirmed-may-duplicate.md) | Accepted | 57, 59 |
| 42 | [A candidate carries both its readable name and its lasting one](0042-a-candidate-carries-both-its-readable-name-and-its-lasting-one.md) | Accepted | 44 |
| 43 | [`config.toml` holds what an install is](0043-config-holds-what-an-install-is.md) | Accepted | 50 |
| 44 | [Naming a value is a second question a destination answers](0044-naming-a-value-is-a-second-question-a-destination-answers.md) | Accepted |  |
| 45 | [A delivery may carry its own content, and the reservation holds it](0045-a-delivery-may-carry-its-own-content.md) | Accepted | 61 |
| 46 | [The shell is one face, one size, ink on white, and processing is a surface](0046-the-shell-is-one-face-one-size-ink-on-white-and-processing-is-a-surface.md) | Superseded | 52, 54, 71, 72 |
| 47 | [A command is published by the surface, and a binding names its key](0047-a-command-is-published-by-the-surface-and-a-binding-names-its-key.md) | Accepted | 87, 89, 90 |
| 48 | [An operation is leased for sending](0048-an-operation-is-leased-for-sending.md) | Accepted |  |
| 49 | [An account may be held by the daemon and set from the settings page](0049-an-account-may-be-held-by-the-daemon.md) | Accepted |  |
| 50 | [A pool setting is pool state, its list closed and handed to core](0050-pool-settings-are-pool-state.md) | Accepted | 51, 89 |
| 51 | [An unfurl is the daemon's, read on demand, and is not enrichment](0051-an-unfurl-is-the-daemons-and-is-not-enrichment.md) | Accepted |  |
| 52 | [Reading by day is a reader's choice, and the register has two layouts](0052-reading-by-day-is-a-readers-choice.md) | Superseded | 73 |
| 53 | [A reservation nothing has tried does not seal a capture](0053-a-reservation-nothing-has-tried-does-not-seal-a-capture.md) | Accepted |  |
| 54 | [The shell speaks from a status line, and a fired template counts down](0054-the-shell-speaks-from-a-status-line.md) | Partly superseded | 74 |
| 55 | [A path field says which part of the path it holds](0055-a-path-field-says-which-part-of-the-path-it-holds.md) | Accepted |  |
| 56 | [The pool measures a picture from its bytes](0056-the-pool-measures-a-picture-from-its-bytes.md) | Accepted |  |
| 57 | [A capture can be routed as its attachments alone](0057-a-capture-can-be-routed-as-its-attachments-alone.md) | Accepted | 59 |
| 58 | [A reclaim walks the blob store, and a transaction that names a blob checks it is there](0058-a-reclaim-walks-the-blob-store-and-a-naming-transaction-checks-its-blob.md) | Accepted |  |
| 59 | [One block per file, and a multi-block delivery names its channel](0059-one-block-per-file-and-a-multi-block-delivery-names-its-channel.md) | Accepted | 66, 80 |
| 60 | [A driver answers how much it holds, and the host owns the paths](0060-a-driver-answers-how-much-it-holds-and-the-host-owns-the-paths.md) | Accepted |  |
| 61 | [A conversion is a named argument a kind publishes](0061-a-conversion-is-a-named-argument-a-kind-publishes.md) | Accepted |  |
| 62 | [A candidates request carries the arguments a field depends on](0062-a-candidates-request-carries-the-arguments-a-field-depends-on.md) | Accepted |  |
| 63 | [A template may ask for an argument each time it is applied](0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md) | Accepted |  |
| 64 | [A re-read answers to the source's word, and a divergence continues](0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md) | Accepted |  |
| 65 | [The feed may be read by when each item was processed](0065-the-feed-may-be-read-by-when-each-item-was-processed.md) | Accepted |  |
| 66 | [A delivered record may be withdrawn](0066-a-delivered-record-may-be-withdrawn.md) | Accepted |  |
| 67 | [A batch is the host's, and the log keeps its id](0067-a-batch-is-the-hosts-and-the-log-keeps-its-id.md) | Accepted, partly superseded | 84 |
| 68 | [A derived note name is a short slug, and is never appended to](0068-a-derived-note-name-is-a-short-slug-and-is-never-appended-to.md) | Accepted |  |
| 69 | [Every decision that makes a delivery waits a short window](0069-every-decision-that-makes-a-delivery-waits-a-short-window.md) | Accepted |  |
| 70 | [A filter may name words](0070-a-filter-may-name-words.md) | Accepted |  |
| 71 | [The shell is drawn for a phone first, in blocks on three surfaces](0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md) | Accepted | 72, 76 |
| 72 | [Processing is a quick sheet and a route in steps](0072-processing-is-a-quick-sheet-and-a-route-in-steps.md) | Accepted | 76, 90 |
| 73 | [The register is read by day, and the rail goes](0073-the-register-is-read-by-day-and-the-rail-goes.md) | Accepted | 85 |
| 74 | [The status line is at the foot of the lists, while something is true](0074-the-status-line-is-at-the-foot-of-the-lists-while-something-is-true.md) | Accepted |  |
| 75 | [A setting left unset is drawn as its default](0075-a-setting-left-unset-is-drawn-as-its-default.md) | Accepted |  |
| 76 | [A wide window draws the same views, with a wide form of each piece](0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md) | Proposed | 90 |
| 77 | [The command line runs on Bun and draws with OpenTUI](0077-the-command-line-runs-on-bun-and-draws-with-opentui.md) | Accepted |  |
| 78 | [The pool orders what a person picks from, by frecency](0078-the-pool-orders-what-a-person-picks-from-by-frecency.md) | Accepted |  |
| 79 | [A link Karakeep already keeps is appended to, never resaved](0079-a-link-already-kept-is-appended-to-never-resaved.md) | Accepted |  |
| 80 | [A capture becomes a bookmark per link and per file, and the words are a best guess](0080-a-capture-becomes-a-bookmark-per-link-and-per-file.md) | Accepted |  |
| 81 | [A live pool exists, so what notemap stores changes only by migration](0081-a-live-pool-changes-only-by-migration.md) | Accepted |  |
| 82 | [The store's migrations start from a baseline, in raw SQL](0082-the-stores-migrations-start-from-a-baseline-in-raw-sql.md) | Accepted |  |
| 83 | [A spec describes the system as it is, and what shipped is git history](0083-what-shipped-is-git-history-not-the-specs.md) | Accepted |  |
| 84 | [The pool runs a batch, item by item](0084-the-pool-runs-a-batch-item-by-item.md) | Accepted |  |
| 85 | [A band heads a day, a month or a year, by how recent](0085-a-band-heads-a-day-a-month-or-a-year-by-how-recent.md) | Accepted |  |
| 86 | [A kind says which form it takes, from a closed list](0086-a-kind-says-which-form-it-takes-from-a-closed-list.md) | Accepted |  |
| 87 | [Command ids are a typed catalogue, which holds no deeds](0087-command-ids-are-a-typed-catalogue-which-holds-no-deeds.md) | Accepted | 88, 89 |
| 88 | [The command palette lists commands only, on a subject fixed when it opens](0088-the-command-palette-lists-commands-only-on-a-subject-fixed-when-it-opens.md) | Accepted |  |
| 89 | [The keys are the pool's, and only what was changed is kept](0089-the-keys-are-the-pools-and-only-what-was-changed-is-kept.md) | Accepted |  |
| 90 | [A wide window routes by one form in two places, walked by the keys](0090-a-wide-window-routes-by-one-form-in-two-places-walked-by-the-keys.md) | Accepted |  |
