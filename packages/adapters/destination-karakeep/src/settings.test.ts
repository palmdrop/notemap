import type { JsonObject } from "@notemap/core";
import { createAjvSchemaValidator } from "@notemap/schema-ajv";
import { describe, expect, it } from "vitest";

import { asKarakeepArguments, karakeepCapabilities } from "./capabilities";
import { KARAKEEP_ACCOUNT, asKarakeepCredential } from "./credentials";
import { asKarakeepSettings, karakeepSettings } from "./settings";

const validator = createAjvSchemaValidator();
const check = (settings: JsonObject) =>
  validator.validate(karakeepSettings([]), settings);
const account = (held: JsonObject) =>
  validator.validate(KARAKEEP_ACCOUNT, held);

describe("the settings a person fills in", () => {
  it("takes an account and nothing else", () => {
    expect(check({ account: "home" })).toEqual([]);
    expect(check({ account: "home", list: "x" })).not.toEqual([]);
    expect(check({ account: "home", key: "secret" })).not.toEqual([]);
  });

  it("refuses settings naming no account", () => {
    expect(check({})).not.toEqual([]);
    expect(check({ account: "" })).not.toEqual([]);
  });

  it("offers the declared accounts without constraining to them", () => {
    expect(
      validator.validate(karakeepSettings(["home"]), { account: "retired" }),
    ).toEqual([]);
    expect(karakeepSettings([])["properties"]).not.toHaveProperty(
      "account.examples",
    );
    expect(karakeepSettings(["home"])["properties"]).toHaveProperty(
      "account.examples",
      ["home"],
    );
  });

  it("is read back only where it names an account", () => {
    expect(asKarakeepSettings({ account: "home" })).toEqual({
      account: "home",
    });
    expect(asKarakeepSettings({ account: "" })).toBeUndefined();
    expect(asKarakeepSettings({ account: 3 })).toBeUndefined();
  });
});

describe("the account", () => {
  /** Self-hosted: there is no Karakeep to default to. */
  it("must say where the server is, over http", () => {
    expect(account({ baseUrl: "https://keep.example.com" })).toEqual([]);
    expect(account({})).not.toEqual([]);
    expect(account({ baseUrl: "ftp://keep.example.com" })).not.toEqual([]);
    expect(account({ baseUrl: "https://k", username: "me" })).not.toEqual([]);
  });

  it("is read into a key and an address without its trailing slash", () => {
    expect(
      asKarakeepCredential({
        baseUrl: "https://keep.example.com//",
        secret: "s",
      }),
    ).toEqual({ key: "s", baseUrl: "https://keep.example.com" });
  });

  it("is refused where it carries no address", () => {
    expect(() => asKarakeepCredential({ name: "home", secret: "s" })).toThrow(
      /home carries no address/,
    );
    expect(() => asKarakeepCredential({ baseUrl: "", secret: "s" })).toThrow();
  });
});

describe("the arguments", () => {
  it("are a list and nothing else", () => {
    const [create] = karakeepCapabilities([]);
    const args = (held: JsonObject) =>
      validator.validate(create?.argumentsSchema ?? {}, held);

    expect(args({ list: "l1" })).toEqual([]);
    expect(args({})).toEqual([]);
    expect(args({ list: "l1", channel: "c" })).not.toEqual([]);
  });

  it("may name a list, or none", () => {
    expect(asKarakeepArguments({})).toEqual({});
    expect(asKarakeepArguments({ list: "l1" })).toEqual({ list: "l1" });
  });

  it("are unreadable where the list is not a name", () => {
    expect(asKarakeepArguments({ list: "" })).toBeUndefined();
    expect(asKarakeepArguments({ list: 3 })).toBeUndefined();
  });
});
