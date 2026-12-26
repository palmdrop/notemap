import { describe, expect, it } from "vitest";

import type { DestinationKind } from "@notemap/client";

import { lookOf, templateIcon } from "./looks";

const KANBAN: DestinationKind = {
  name: "kanban",
  label: "a kanban board",
  unit: "card",
  form: "board",
  settingsSchema: {},
};

describe("how a kind is drawn", () => {
  it("draws a made-up kind by its own label, unit and form", () => {
    expect(lookOf([KANBAN], "kanban")).toEqual({
      label: "a kanban board",
      unit: "card",
      icon: "grid",
      byPath: false,
    });
  });

  it("draws each form by its own icon", () => {
    const forms: DestinationKind["form"][] = [
      "folder",
      "remote-folder",
      "board",
      "bookmarks",
    ];
    expect(
      forms.map((form) => lookOf([{ ...KANBAN, form }], "kanban").icon),
    ).toEqual(["folder", "cloud", "grid", "link"]);
  });

  it("draws a kind the cache does not hold by its name, as a thing, with the generic icon", () => {
    expect(lookOf([KANBAN], "abacus")).toEqual({
      label: "abacus",
      unit: "thing",
      icon: "file",
      byPath: false,
    });
  });

  it("draws a form this shell does not know with the generic icon, by its own label and unit", () => {
    const later = { ...KANBAN, form: "timeline" } as unknown as DestinationKind;
    expect(lookOf([later], "kanban")).toEqual({
      label: "a kanban board",
      unit: "card",
      icon: "file",
      byPath: false,
    });
  });

  it("draws the same fallback before any kind is cached", () => {
    expect(lookOf(undefined, "kanban")).toEqual({
      label: "kanban",
      unit: "thing",
      icon: "file",
      byPath: false,
    });
  });

  it("draws a template that appends as the note it appends to", () => {
    const look = lookOf([KANBAN], "kanban");
    expect(templateIcon({ capability: "append" }, look)).toBe("file");
    expect(templateIcon({ capability: "create" }, look)).toBe("grid");
  });
});
