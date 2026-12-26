import type { ActionKind } from "@notemap/client";

import {
  destination,
  flattened,
  nothing,
  reason,
  refusal,
  released,
  setting,
  template,
  trigger,
  type Fact,
  type Naming,
  type Pair,
  type Reading,
} from "./actions";

export const VIEW_NAMES = [
  "routing",
  "captures",
  "classification",
  "pool",
] as const;

export type ViewName = (typeof VIEW_NAMES)[number];

/**
 * Everything the shell does with one kind. `fact` is `"detail"` for a kind with
 * no fact of its own, whose detail is drawn flattened. A kind in no view is
 * drawn nowhere: a route waiting out its window is in flight on the status line,
 * and ends as a landing or a cancellation, which is the row that stays.
 */
type Kind = {
  /** On a row, where the pool's name with its hyphens spaced is not it. */
  readonly word?: string;
  readonly fact: Reading | "detail";
  readonly notice?: true;
  readonly view?: ViewName;
};

/** In the order each view lists its kinds, which is the order the URL carries them in. */
const KINDS = {
  routed: { fact: nothing, notice: true, view: "routing" },
  "delivery-failed": { fact: refusal, notice: true, view: "routing" },
  "delivery-cancelled": { fact: trigger, notice: true, view: "routing" },
  "delivery-withdrawn": { fact: trigger, notice: true, view: "routing" },
  "delivery-reinstated": { fact: trigger, notice: true, view: "routing" },
  "mark-amended": {
    word: "manual amended",
    fact: nothing,
    notice: true,
    view: "routing",
  },

  captured: { fact: nothing, view: "captures" },
  amended: { fact: nothing, view: "captures" },
  revised: { fact: nothing, view: "captures" },
  "artifact-added": { fact: "detail", view: "captures" },
  "artifact-corrected": { fact: "detail", view: "captures" },

  tagged: { fact: trigger, view: "classification" },
  untagged: { fact: trigger, view: "classification" },
  "suggestion-added": { fact: "detail", view: "classification" },
  "suggestion-accepted": { fact: "detail", view: "classification" },
  "suggestion-rejected": { fact: "detail", view: "classification" },
  archived: { word: "discarded", fact: reason, view: "classification" },
  unarchived: { word: "undiscarded", fact: nothing, view: "classification" },

  "destination-created": { fact: destination, view: "pool" },
  "destination-renamed": { fact: destination, view: "pool" },
  "destination-reconfigured": { fact: destination, view: "pool" },
  "destination-retired": { fact: destination, view: "pool" },
  "destination-unretired": { fact: destination, view: "pool" },
  "destination-deleted": { fact: destination, view: "pool" },
  "template-created": { fact: template, view: "pool" },
  "template-edited": { fact: template, view: "pool" },
  "template-deleted": { fact: template, view: "pool" },
  "pool-setting-changed": { fact: setting, view: "pool" },
  "enrichment-requested": { fact: "detail", view: "pool" },
  "work-failed": { fact: refusal, notice: true, view: "pool" },
  "work-abandoned": { fact: refusal, notice: true, view: "pool" },
  "assets-released": { fact: released, view: "pool" },
  purged: { fact: nothing, view: "pool" },
  "actions-cleared": { fact: nothing, view: "pool" },

  "delivery-held": { fact: "detail" },
  "template-fired": { fact: template },
} as const satisfies Record<ActionKind, Kind>;

/** A kind newer than this shell is drawn, its detail flattened, and said nowhere else. */
const TABLE: Readonly<Partial<Record<string, Kind>>> = KINDS;

export function kindWord(kind: string): string {
  return TABLE[kind]?.word ?? kind.replaceAll("-", " ");
}

export function drawable(kind: string): boolean {
  const held = TABLE[kind];
  return held === undefined || held.view !== undefined;
}

export function saidAsNotice(kind: string): boolean {
  return TABLE[kind]?.notice === true;
}

export function factOf(
  kind: string,
  detail: Record<string, unknown>,
  naming: Naming,
): Fact | undefined {
  const fact = TABLE[kind]?.fact;
  return typeof fact === "function" ? fact(detail, naming) : undefined;
}

/** The detail drawn whole, for a kind with no fact of its own, and nothing for one with. */
export function pairsOf(
  kind: string,
  detail: Record<string, unknown>,
): readonly Pair[] {
  const fact = TABLE[kind]?.fact ?? "detail";
  return fact === "detail" ? flattened(detail) : [];
}

export function kindsOfView(view: ViewName): readonly ActionKind[] {
  return (Object.keys(KINDS) as ActionKind[]).filter(
    (kind) => TABLE[kind]?.view === view,
  );
}
