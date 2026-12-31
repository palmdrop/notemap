import { recordAction } from "../actions";
import { enqueueMirrorWrite } from "../mirror/mirror";
import { ok, refused } from "#utils/result";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { PoolSettingName } from "#types/domain/ids";
import type { JsonObject, JsonValue } from "#types/json";
import type {
  ChosenKeys,
  PoolSetting,
  PoolSettingDescriptor,
  PoolSettingValue,
} from "#types/domain/pool-setting";
import type { Result } from "#types/result";
import { chosenFor, keyChangeOf, MOST_KEYS, withKeyChange } from "./keys";

/** What a change to a setting of each type has to be. */
const EXPECTED = {
  boolean: "boolean",
  keys: "key-change",
} as const satisfies Record<PoolSettingDescriptor["type"], string>;

/** Facts and no sentence, on the table `http-v1.md` already states. */
export type PoolSettingRefusal =
  | {
      readonly kind: "unknown-pool-setting";
      readonly setting: PoolSettingName;
      readonly allowed: readonly PoolSettingName[];
    }
  | {
      readonly kind: "pool-setting-invalid";
      readonly setting: PoolSettingName;
      readonly expected: (typeof EXPECTED)[PoolSettingDescriptor["type"]];
    }
  | {
      readonly kind: "pool-setting-full";
      readonly setting: PoolSettingName;
      readonly limit: number;
    };

export const POOL_SETTINGS: readonly PoolSettingDescriptor[] = [
  { name: "unfurl" as PoolSettingName, type: "boolean", default: true },
  { name: "keys" as PoolSettingName, type: "keys", default: {} },
];

export async function list(
  config: PoolConfig,
  ports: PoolPorts,
): Promise<readonly PoolSetting[]> {
  const held = await ports.store.poolSettings();
  const changed = new Map(held.map((record) => [record.name, record.value]));

  return config.poolSettings.map((declared) => ({
    name: declared.name,
    value: changed.get(declared.name) ?? declared.default,
  }));
}

function declaredSetting(
  config: PoolConfig,
  name: PoolSettingName,
): PoolSettingDescriptor | undefined {
  return config.poolSettings.find((each) => each.name === name);
}

/** What a change makes of a setting: its next value and what the log says of it, or nothing to do. */
type Outcome =
  | {
      readonly kind: "changed";
      readonly value: PoolSettingValue;
      readonly detail: JsonObject;
    }
  | { readonly kind: "same"; readonly value: PoolSettingValue }
  | { readonly kind: "full"; readonly limit: number };

/** Read off what was sent before the store is asked anything, then applied to what it holds. */
type Applied = (stored: PoolSettingValue | undefined) => Outcome;

function toBoolean(declared: boolean, value: JsonValue): Applied | undefined {
  if (typeof value !== "boolean") return undefined;
  return (stored) =>
    stored === value
      ? { kind: "same", value }
      : {
          kind: "changed",
          value,
          detail: { from: stored ?? declared, to: value },
        };
}

function toKeys(declared: ChosenKeys, value: JsonValue): Applied | undefined {
  const change = keyChangeOf(value);
  if (change === undefined) return undefined;

  return (stored) => {
    const held = (stored ?? declared) as ChosenKeys;
    const from = chosenFor(held, change.command);
    const to = "reset" in change ? undefined : change.key;
    if (from === to) return { kind: "same", value: held };

    const next = withKeyChange(held, change);
    if (from === undefined && Object.keys(next).length > MOST_KEYS) {
      return { kind: "full", limit: MOST_KEYS };
    }
    return {
      kind: "changed",
      value: next,
      detail: {
        command: change.command,
        ...(from === undefined ? {} : { from }),
        ...(to === undefined ? {} : { to }),
      },
    };
  };
}

function applying(
  declared: PoolSettingDescriptor,
  value: JsonValue,
): Applied | undefined {
  switch (declared.type) {
    case "boolean":
      return toBoolean(declared.default, value);
    case "keys":
      return toKeys(declared.default, value);
  }
}

export function change(
  config: PoolConfig,
  ports: PoolPorts,
  name: PoolSettingName,
  value: JsonValue,
): Promise<Result<PoolSetting, PoolSettingRefusal>> {
  const declared = declaredSetting(config, name);
  if (declared === undefined) {
    return Promise.resolve(
      refused<PoolSetting, PoolSettingRefusal>({
        kind: "unknown-pool-setting",
        setting: name,
        allowed: config.poolSettings.map((each) => each.name),
      }),
    );
  }

  const apply = applying(declared, value);
  if (apply === undefined) {
    return Promise.resolve(
      refused<PoolSetting, PoolSettingRefusal>({
        kind: "pool-setting-invalid",
        setting: name,
        expected: EXPECTED[declared.type],
      }),
    );
  }

  return ports.store.transaction(async (tx) => {
    const before = await tx.poolSettings();
    const outcome = apply(before.find((each) => each.name === name)?.value);
    if (outcome.kind === "full") {
      return refused<PoolSetting, PoolSettingRefusal>({
        kind: "pool-setting-full",
        setting: name,
        limit: outcome.limit,
      });
    }
    const settled = { name, value: outcome.value };
    if (outcome.kind === "same") {
      return ok<PoolSetting, PoolSettingRefusal>(settled);
    }

    const at = ports.clock.now();
    await tx.setPoolSetting({ ...settled, changedAt: at });

    await recordAction(ports, tx, {
      kind: "pool-setting-changed",
      by: { kind: "person" },
      at,
      detail: { setting: name, ...outcome.detail },
    });
    await enqueueMirrorWrite(
      ports,
      tx,
      { kind: "pool-setting", setting: name },
      at,
    );

    return ok<PoolSetting, PoolSettingRefusal>(settled);
  });
}
