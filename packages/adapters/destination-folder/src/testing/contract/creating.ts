import { Rejected, type PayloadTypeName } from "@notemap/core";
import { describe, expect, it } from "vitest";

import { bytes, deliveredAsset, delivery } from "../builders";
import type { FolderFixture } from "../folder";
import { delivered, meanwhile, opener, outputOf, rejected } from "./support";

export function creating(fixture: FolderFixture): void {
  const open = opener(fixture);

  describe("creating a note", () => {
    it("lands the note with its frontmatter and its body, and points at it relatively", async () => {
      const folder = await open({ frontmatter: "full" });

      const outcome = await folder.deliver(
        delivery({
          arguments: { directory: "inbox", filename: "a thought.md" },
          tags: ["kind/quote"],
        }),
      );

      expect(outcome).toMatchObject({
        kind: "delivered",
        pointer: "inbox/a thought.md",
      });
      const written = (await folder.read("inbox/a thought.md")) ?? "";
      expect(written).toContain("id: 'item-1'");
      expect(written).toContain("captured_at: '2026-08-11T14:23:05.000Z'");
      expect(written).toContain("derived_from: 'urn:commons:item:item-1'");
      expect(written).toContain("- 'kind/quote'");
      expect(written.endsWith("a thought\n")).toBe(true);
    });

    it("derives a filename from the first line when the arguments name none", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        delivery({
          arguments: { directory: "inbox" },
          content: { text: "Read: Borges — Ficciones\nand then the rest" },
        }),
      );

      expect(outcome).toMatchObject({
        pointer: "inbox/read-borges-ficciones.md",
      });
    });

    it("falls back to the item id where there is no prose at all", async () => {
      const folder = await open();

      expect(
        await folder.deliver(
          delivery({ arguments: { directory: "" }, content: { count: 4 } }),
        ),
      ).toMatchObject({ pointer: "item-1.md" });
    });

    it("writes into the root itself when the directory is empty", async () => {
      const folder = await open();

      await folder.deliver(
        delivery({ arguments: { directory: "", filename: "a.md" } }),
      );

      expect(await folder.files()).toEqual(["a.md"]);
    });

    it("makes a folder three levels deep that is not there", async () => {
      const folder = await open();

      await folder.deliver(
        delivery({ arguments: { directory: "a/b/c", filename: "n.md" } }),
      );

      expect(await folder.files()).toEqual(["a/b/c/n.md"]);
    });

    it("refuses rather than overwriting a note that is already there", async () => {
      const folder = await open();
      await folder.write("inbox/a.md", "theirs\n");

      const outcome = await folder.deliver(
        delivery({ arguments: { directory: "inbox", filename: "a.md" } }),
      );

      expect(outcome).toEqual({
        kind: "rejected",
        detail: "inbox/a.md is already there",
      });
      expect(await folder.read("inbox/a.md")).toBe("theirs\n");
    });

    it("refuses a name that is taken before writing any asset", async () => {
      const folder = await open();
      await folder.write("inbox/a.md", "theirs\n");
      const photo = deliveredAsset("photo", "photo.png", bytes("PNG"));

      const outcome = await folder.deliver(
        delivery({
          arguments: { directory: "inbox", filename: "a.md" },
          assets: [photo],
        }),
      );

      expect(outcome).toEqual({
        kind: "rejected",
        detail: "inbox/a.md is already there",
      });
      expect(await folder.files()).toEqual(["inbox/a.md"]);
      expect(photo.opens()).toBe(0);
    });

    it("looks for a folder in the note's place before writing any asset", async () => {
      const folder = await open();
      await folder.makeFolder("inbox/a.md");

      for (const [capability, args] of [
        ["create", { directory: "inbox", filename: "a.md" }],
        ["append", { path: "inbox/a.md" }],
        ["create-or-append", { path: "inbox/a.md" }],
      ] as const) {
        const photo = deliveredAsset("photo", "photo.png", bytes("PNG"));

        expect(
          await folder.deliver(
            delivery({ capability, arguments: args, assets: [photo] }),
          ),
        ).toEqual({
          kind: "rejected",
          detail: "inbox/a.md is a folder, not a note",
        });
        expect(photo.opens()).toBe(0);
      }
      expect(await folder.files()).toEqual([]);
    });

    it("refuses a name taken between the look and the write, leaving theirs", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        delivery({
          arguments: { directory: "inbox", filename: "a.md" },
          assets: [meanwhile(() => folder.write("inbox/a.md", "theirs\n"))],
        }),
      );

      expect(outcome).toEqual({
        kind: "rejected",
        detail: "inbox/a.md is already there",
      });
      expect(await folder.read("inbox/a.md")).toBe("theirs\n");
    });

    it("refuses where a folder stands in the note's place", async () => {
      const folder = await open();
      await folder.makeFolder("inbox/a.md");

      expect(
        await folder.deliver(
          delivery({ arguments: { directory: "inbox", filename: "a.md" } }),
        ),
      ).toEqual({
        kind: "rejected",
        detail: "inbox/a.md is a folder, not a note",
      });
    });

    it("falls back to a fenced JSON block for a payload type with no renderer", async () => {
      const folder = await open({ renderers: {} });

      await folder.deliver(
        delivery({
          type: "walk" as PayloadTypeName,
          arguments: { directory: "", filename: "a.md" },
          content: { nodes: ["one"] },
        }),
      );

      expect(await folder.read("a.md")).toContain("```json");
    });

    it("refuses arguments that are not a create argument set", async () => {
      const folder = await open();

      expect(
        await folder.deliver(delivery({ arguments: { directory: 5 } })),
      ).toEqual({
        kind: "rejected",
        detail: "that is not a create argument set",
      });
    });

    it("rejects a capability it never declared, since no later attempt will grow one", async () => {
      const folder = await open();

      expect(await folder.deliver(delivery({ capability: "summon" }))).toEqual({
        kind: "rejected",
        detail: "no capability named summon",
      });
      await expect(
        folder.preview(delivery({ capability: "summon" })),
      ).rejects.toThrow(new Rejected("no capability named summon"));
      expect(await folder.files()).toEqual([]);
    });
  });

  describe("what a delivery says it wrote", () => {
    it("answers the whole note it created, nothing to confess, and no url", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        delivery({ arguments: { directory: "inbox", filename: "a.md" } }),
      );

      expect(await outputOf(outcome)).toEqual({
        mediaType: "text/markdown",
        text: await folder.read("inbox/a.md"),
      });
      expect(delivered(outcome).output?.note).toBeUndefined();
      expect(delivered(outcome).url).toBeUndefined();
    });

    it("answers what an append inserted, not the note it was inserted into", async () => {
      const folder = await open();
      await folder.write("log.md", "# Log\n\nyesterday\n");

      const outcome = await folder.deliver(
        delivery({ capability: "append", arguments: { path: "log.md" } }),
      );

      expect((await outputOf(outcome)).text).toBe("a thought\n");
      expect(await folder.read("log.md")).toContain("yesterday");
    });

    it("answers the whole note where the append brought one into being", async () => {
      const folder = await open({ frontmatter: "full" });

      const outcome = await folder.deliver(
        delivery({ capability: "append", arguments: { path: "log.md" } }),
      );

      const written = await folder.read("log.md");
      expect((await outputOf(outcome)).text).toBe(written);
      expect(written).toContain("id: 'item-1'");
    });

    it("answers the inserted fragment for the capability that decides at delivery", async () => {
      const folder = await open();
      await folder.write("log.md", "# Log\n\nyesterday\n");

      const outcome = await folder.deliver(
        delivery({
          capability: "create-or-append",
          arguments: { path: "log.md" },
        }),
      );

      expect((await outputOf(outcome)).text).toBe("a thought\n");
    });
  });

  describe("nothing escapes the root", () => {
    const outside = [
      { directory: "..", filename: "escaped.md" },
      { directory: "inbox/../..", filename: "escaped.md" },
      { directory: "", filename: "../escaped.md" },
    ];

    it.each(outside)("refuses %o and writes nothing", async (args) => {
      const folder = await open();

      rejected(await folder.deliver(delivery({ arguments: args })));
      expect(await folder.files()).toEqual([]);
    });

    it("refuses an append naming the root itself", async () => {
      const folder = await open();

      expect(
        await folder.deliver(
          delivery({ capability: "append", arguments: { path: "." } }),
        ),
      ).toEqual({ kind: "rejected", detail: ". names the destination itself" });
    });

    it("refuses an append, and a create-or-append, out of the root", async () => {
      const folder = await open();

      for (const capability of ["append", "create-or-append"]) {
        rejected(
          await folder.deliver(
            delivery({ capability, arguments: { path: "../escaped.md" } }),
          ),
        );
      }
      expect(await folder.files()).toEqual([]);
    });
  });
}
