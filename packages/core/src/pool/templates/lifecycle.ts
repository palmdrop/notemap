import { recordAction } from "../actions";
import { enqueueMirrorRemove, enqueueMirrorWrite } from "../mirror/mirror";
import { normalised } from "../items/tags";
import { FOLDER_ARGUMENT } from "../destinations/vocabulary";
import { checkPatterns } from "./patterns";
import { sameJson } from "#utils/json";
import { ok, refused } from "#utils/result";
import type { PoolPorts, PoolTx } from "#types/api/ports";
import type { ActionKind } from "#types/domain/action-log";
import type {
  DestinationId,
  RoutingTemplateId,
  TagName,
  Timestamp,
} from "#types/domain/ids";
import type {
  AskedArguments,
  RoutingTemplate,
  RoutingTemplateChanges,
  RoutingTemplateDraft,
  RoutingTemplateRecord,
} from "#types/domain/template";
import { TRIGGER_TAG_NAMESPACE } from "#types/domain/template";
import type { JsonObject } from "#types/json";
import type { PickKey, Result } from "#types/result";
import { ranking } from "../ranking";

/**
 * Everything a template can be refused for before anything is attempted. The
 * arguments are not among them: a pattern is checked when it is written
 * (statically total, so it expands for every item), and whether the capability
 * still accepts them is a live question the report answers.
 */
export type RoutingTemplateRefusal =
  | {
      readonly kind: "unknown-template";
      readonly template: RoutingTemplateId;
    }
  | {
      readonly kind: "unknown-destination";
      readonly destination: DestinationId;
    }
  /** Not a tag at all — empty, or nothing but space. */
  | { readonly kind: "trigger-tag-invalid"; readonly tag: string }
  /** A tag, but outside the reserved namespace a trigger tag must live in. */
  | { readonly kind: "trigger-tag-unreserved"; readonly tag: string }
  | {
      readonly kind: "trigger-tag-taken";
      readonly tag: TagName;
      readonly template: RoutingTemplateId;
    }
  /** A pattern naming something no item has. Refused when it is written. */
  | {
      readonly kind: "unknown-pattern-field";
      readonly pattern: string;
      readonly field: string;
    }
  | {
      readonly kind: "unknown-pattern-format";
      readonly pattern: string;
      readonly format: string;
    }
  /** A field that cannot be asked: unnamed, or the folder mode, which is core's. */
  | { readonly kind: "asked-invalid"; readonly field: string };

export type TemplateCreationRefusal = Exclude<
  RoutingTemplateRefusal,
  { readonly kind: "unknown-template" }
>;

export type TemplateDeletionRefusal = Extract<
  RoutingTemplateRefusal,
  { readonly kind: "unknown-template" }
>;

type Written = Result<RoutingTemplate, RoutingTemplateRefusal>;

type TriggerTagRefusal = Extract<
  RoutingTemplateRefusal,
  {
    kind:
      "trigger-tag-invalid" | "trigger-tag-unreserved" | "trigger-tag-taken";
  }
>;

export function list(
  ports: PoolPorts,
  by?: PickKey,
): Promise<readonly RoutingTemplate[]> {
  return ports.store.routingTemplates(ranking(ports, by));
}

export function read(
  ports: PoolPorts,
  id: RoutingTemplateId,
): Promise<RoutingTemplate | undefined> {
  return ports.store.routingTemplate(id);
}

export function create(
  ports: PoolPorts,
  draft: RoutingTemplateDraft,
): Promise<Result<RoutingTemplate, TemplateCreationRefusal>> {
  return ports.store.transaction(async (tx) => {
    if ((await tx.destination(draft.destination)) === undefined) {
      return refused<RoutingTemplate, TemplateCreationRefusal>({
        kind: "unknown-destination",
        destination: draft.destination,
      });
    }

    const unwritable = checkPatterns(draft.arguments);
    if (unwritable !== undefined) {
      return refused<RoutingTemplate, TemplateCreationRefusal>(unwritable);
    }

    const unaskable = checkAsked(draft.asked);
    if (unaskable !== undefined) {
      return refused<RoutingTemplate, TemplateCreationRefusal>(unaskable);
    }

    const trigger = await triggerTag(tx, draft.triggerTag, undefined);
    if (trigger.kind === "refused") return trigger;

    const at = ports.clock.now();
    const record: RoutingTemplateRecord = {
      id: ports.ids.next<RoutingTemplateId>(),
      name: draft.name,
      destination: draft.destination,
      capability: draft.capability,
      arguments: draft.arguments,
      ...asking(draft.asked),
      folder: draft.folder ?? "create",
      ...(trigger.value === undefined ? {} : { triggerTag: trigger.value }),
      createdAt: at,
    };

    const stored = await tx.insertRoutingTemplate(record);
    await changed(ports, tx, "template-created", stored, at, {
      name: stored.name,
      destination: stored.destination,
      capability: stored.capability,
      ...(stored.triggerTag === undefined ? {} : { tag: stored.triggerTag }),
    });

    return ok<RoutingTemplate, TemplateCreationRefusal>(stored);
  });
}

export function edit(
  ports: PoolPorts,
  id: RoutingTemplateId,
  changes: RoutingTemplateChanges,
): Promise<Written> {
  return ports.store.transaction(async (tx) => {
    const held = await tx.routingTemplate(id);
    if (held === undefined) {
      return refused<RoutingTemplate, RoutingTemplateRefusal>({
        kind: "unknown-template",
        template: id,
      });
    }

    if (
      changes.destination !== undefined &&
      changes.destination !== held.destination &&
      (await tx.destination(changes.destination)) === undefined
    ) {
      return refused<RoutingTemplate, RoutingTemplateRefusal>({
        kind: "unknown-destination",
        destination: changes.destination,
      });
    }

    if (changes.arguments !== undefined) {
      const unwritable = checkPatterns(changes.arguments);
      if (unwritable !== undefined) {
        return refused<RoutingTemplate, RoutingTemplateRefusal>(unwritable);
      }
    }

    const unaskable = checkAsked(changes.asked);
    if (unaskable !== undefined) {
      return refused<RoutingTemplate, RoutingTemplateRefusal>(unaskable);
    }

    const trigger =
      changes.triggerTag === undefined
        ? ok<TagName | undefined, RoutingTemplateRefusal>(held.triggerTag)
        : changes.triggerTag === null
          ? ok<TagName | undefined, RoutingTemplateRefusal>(undefined)
          : await triggerTag(tx, changes.triggerTag, id);
    if (trigger.kind === "refused") return trigger;

    const wanted: RoutingTemplateRecord = {
      ...record(held),
      ...(changes.name === undefined ? {} : { name: changes.name }),
      ...(changes.destination === undefined
        ? {}
        : { destination: changes.destination }),
      ...(changes.capability === undefined
        ? {}
        : { capability: changes.capability }),
      ...(changes.arguments === undefined
        ? {}
        : { arguments: changes.arguments }),
      ...(changes.folder === undefined ? {} : { folder: changes.folder }),
    };
    const { asked: _asked, ...unasked } = wanted;
    const asked: RoutingTemplateRecord =
      changes.asked === undefined
        ? wanted
        : { ...unasked, ...asking(changes.asked) };
    const { triggerTag: _held, ...without } = asked;
    const tagged: RoutingTemplateRecord =
      trigger.value === undefined
        ? without
        : { ...without, triggerTag: trigger.value };

    // A changed place is a different place, and establishment does not carry to
    // it. Without this a deliberate reorganisation bricks the template, and the
    // only way out is guessing that re-saving is what fixes it. Repointing a
    // stranded template is the same move made larger: what was established was
    // established somewhere that is no longer where this files.
    const moved =
      (changes.arguments !== undefined &&
        !sameJson(changes.arguments, held.arguments)) ||
      wanted.destination !== held.destination ||
      wanted.capability !== held.capability;
    const { establishedAt: _established, ...unestablished } = tagged;
    const next: RoutingTemplateRecord = moved ? unestablished : tagged;

    if (unchanged(held, next)) {
      return ok<RoutingTemplate, RoutingTemplateRefusal>(held);
    }

    const at = ports.clock.now();
    const stored = await tx.updateRoutingTemplate(next);
    await changed(ports, tx, "template-edited", stored, at, {
      name: stored.name,
      destination: stored.destination,
      capability: stored.capability,
      ...(stored.triggerTag === undefined ? {} : { tag: stored.triggerTag }),
    });

    return ok<RoutingTemplate, RoutingTemplateRefusal>(stored);
  });
}

/**
 * Deleted rather than retired: a destination is retired because records name it
 * forever, and a template names nothing that outlives it. A record made from one
 * carries what it routed as and keeps resolving without it.
 */
export function remove(
  ports: PoolPorts,
  id: RoutingTemplateId,
): Promise<Result<void, TemplateDeletionRefusal>> {
  return ports.store.transaction(async (tx) => {
    const held = await tx.routingTemplate(id);
    if (held === undefined) {
      return refused<void, TemplateDeletionRefusal>({
        kind: "unknown-template",
        template: id,
      });
    }

    const at = ports.clock.now();
    await tx.deleteRoutingTemplate(id);
    await trace(ports, tx, "template-deleted", held, at, { name: held.name });
    await enqueueMirrorRemove(
      ports,
      tx,
      { kind: "template", template: id },
      at,
    );

    return ok<void, TemplateDeletionRefusal>(undefined);
  });
}

/**
 * Reserved and unique. Reserved so a tag with an effect is recognisable as one
 * without consulting anything; unique because two templates claiming one tag is
 * a decision nobody could read off the item afterwards.
 */
async function triggerTag(
  tx: PoolTx,
  wanted: TagName | undefined,
  own: RoutingTemplateId | undefined,
): Promise<Result<TagName | undefined, TriggerTagRefusal>> {
  if (wanted === undefined) {
    return ok<TagName | undefined, TriggerTagRefusal>(undefined);
  }

  const tag = normalised(wanted);
  if (tag === undefined) {
    return refused<TagName | undefined, TriggerTagRefusal>({
      kind: "trigger-tag-invalid",
      tag: wanted,
    });
  }
  if (!tag.startsWith(TRIGGER_TAG_NAMESPACE) || tag === TRIGGER_TAG_NAMESPACE) {
    return refused<TagName | undefined, TriggerTagRefusal>({
      kind: "trigger-tag-unreserved",
      tag,
    });
  }

  const claimed = await tx.routingTemplateByTriggerTag(tag);
  if (claimed !== undefined && claimed.id !== own) {
    return refused<TagName | undefined, TriggerTagRefusal>({
      kind: "trigger-tag-taken",
      tag,
      template: claimed.id,
    });
  }

  return ok<TagName | undefined, TriggerTagRefusal>(tag);
}

function unchanged(
  held: RoutingTemplate,
  next: RoutingTemplateRecord,
): boolean {
  return (
    held.establishedAt === next.establishedAt &&
    held.name === next.name &&
    held.destination === next.destination &&
    held.capability === next.capability &&
    held.folder === next.folder &&
    held.triggerTag === next.triggerTag &&
    sameJson(held.arguments, next.arguments) &&
    sameJson(held.asked ?? {}, next.asked ?? {})
  );
}

/**
 * The folder mode is core's to write, so applying a template cannot be given a
 * value for it.
 */
function checkAsked(
  asked: AskedArguments | undefined,
): Extract<RoutingTemplateRefusal, { kind: "asked-invalid" }> | undefined {
  const field = Object.keys(asked ?? {}).find(
    (name) => name.trim() === "" || name === FOLDER_ARGUMENT,
  );
  return field === undefined ? undefined : { kind: "asked-invalid", field };
}

/** An empty set is a template that asks for nothing, which is stored as absence. */
function asking(asked: AskedArguments | undefined): {
  asked?: AskedArguments;
} {
  return asked === undefined || Object.keys(asked).length === 0
    ? {}
    : { asked };
}

/** Every field the store writes, taken off what it last answered with. */
function record(held: RoutingTemplate): RoutingTemplateRecord {
  const { modifiedAt: _modified, ...fields } = held;
  return fields;
}

async function changed(
  ports: PoolPorts,
  tx: PoolTx,
  kind: ActionKind,
  template: RoutingTemplate,
  at: Timestamp,
  detail: JsonObject,
): Promise<void> {
  await trace(ports, tx, kind, template, at, detail);
  await enqueueMirrorWrite(
    ports,
    tx,
    { kind: "template", template: template.id },
    at,
  );
}

/** A template is not an item, so an entry names it in its detail rather than as its subject. */
function trace(
  ports: PoolPorts,
  tx: PoolTx,
  kind: ActionKind,
  template: RoutingTemplate,
  at: Timestamp,
  detail: JsonObject,
): Promise<void> {
  return recordAction(ports, tx, {
    kind,
    by: { kind: "person" },
    at,
    detail: { template: template.id, ...detail },
  });
}
