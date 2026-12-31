import { failureOf } from "@notemap/client";

import { nameOf } from "../command/catalogue";
import { spoken } from "../command/keys";

export type Pair = { readonly key: string; readonly value: string };

/** The refusal's own name, wherever the flattening put it. */
export function isCode(key: string): boolean {
  return key === "code" || key.endsWith(".code");
}

/** Strings unquoted: `detail` carries facts, and a quote is not one of them. */
function scalar(value: unknown): string {
  return typeof value === "string" ? value : String(value);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nested(value: unknown): boolean {
  return isObject(value) || Array.isArray(value);
}

function into(pairs: Pair[], key: string, value: unknown): void {
  if (isObject(value)) {
    for (const [name, held] of Object.entries(value)) {
      into(pairs, key === "" ? name : `${key}.${name}`, held);
    }
    return;
  }

  if (Array.isArray(value)) {
    // One value while it holds only scalars; a column of numbered rows once it
    // does not, since a joined object says nothing.
    if (value.some(nested)) {
      value.forEach((held, at) => {
        into(pairs, `${key}.${String(at)}`, held);
      });
    } else if (value.length > 0) {
      pairs.push({ key, value: value.map(scalar).join(", ") });
    }
    return;
  }

  pairs.push({ key, value: scalar(value) });
}

/**
 * Every kind's `detail` read the same way: dotted keys, strings unquoted,
 * arrays joined, nested objects flattened.
 *
 * A key with nothing under it — an empty object or an empty array — yields no
 * pair, so every pair drawn has a value.
 */
export function flattened(detail: Record<string, unknown>): readonly Pair[] {
  const pairs: Pair[] = [];
  into(pairs, "", detail);
  return pairs;
}

/**
 * The one fact a row carries beside the words it is about. `trigger` is a
 * tag drawn as the trigger it is; `alarm` is the refusal's own name.
 */
export type Fact = {
  readonly said: string;
  readonly trigger?: boolean;
  readonly alarm?: boolean;
};

/** What a fact needs of the rest of the shell: an id read as a name. */
export type Naming = {
  readonly template: (id: string) => string;
  readonly destination: (id: string) => string;
};

export function namingIn(
  templates: readonly { readonly id: string; readonly name: string }[],
  destinations: readonly { readonly id: string; readonly name: string }[],
): Naming {
  return {
    template: (id) =>
      templates.find((one) => one.id === id)?.name ?? "a template",
    destination: (id) =>
      destinations.find((one) => one.id === id)?.name ?? "a destination",
  };
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function code(detail: Record<string, unknown>): string | undefined {
  return text(failureOf(detail).code);
}

/**
 * How a kind's detail is read for its one fact. An id is never a fact — where
 * the detail carries one, the name it stands for is said instead.
 */
export type Reading = (
  detail: Record<string, unknown>,
  naming: Naming,
) => Fact | undefined;

export const nothing: Reading = () => undefined;

export const refusal: Reading = (detail) => {
  const said = code(detail);
  return said === undefined ? undefined : { said, alarm: true };
};

export const trigger: Reading = (detail) => {
  const said = text(detail["tag"]);
  return said === undefined ? undefined : { said, trigger: true };
};

function named(
  detail: Record<string, unknown>,
  call: (id: string) => string,
  key: string,
): Fact | undefined {
  const said = text(detail["name"]);
  if (said !== undefined) return { said };
  const id = text(detail[key]);
  return id === undefined ? undefined : { said: call(id) };
}

export const template: Reading = (detail, naming) =>
  named(detail, naming.template, "template");

export const destination: Reading = (detail, naming) =>
  named(detail, naming.destination, "destination");

export const reason: Reading = (detail) => {
  const said = text(detail["reason"]);
  return said === undefined ? undefined : { said };
};

/** What the one command a change of keys is about was given: a key, none, or its default. */
function shortcutSaid(detail: Record<string, unknown>): string {
  if (!("to" in detail)) return "default";
  const key = text(detail["to"]);
  return key === undefined ? "not bound" : spoken(key);
}

export const setting: Reading = (detail) => {
  const setting = text(detail["setting"]);
  const command = text(detail["command"]);
  if (setting === "keys" && command !== undefined) {
    return {
      said: `shortcut for ${nameOf(command)} → ${shortcutSaid(detail)}`,
    };
  }
  return setting === undefined
    ? undefined
    : { said: `${setting} → ${scalar(detail["to"])}` };
};

export const released: Reading = (detail) => {
  const assets = detail["assets"];
  return Array.isArray(assets)
    ? { said: `${String(assets.length)} released` }
    : undefined;
};
