import { Rejected } from "@notemap/core";
import { describe, expect, it } from "vitest";

import { bytes, deliveredAsset, delivery, TEXT } from "../builders";
import type { FolderFixture } from "../folder";
import { opener, outputOf, renderWithAssets, textOf } from "./support";

export function previewing(fixture: FolderFixture): void {
  const open = opener(fixture);

  describe("what a delivery says it would write", () => {
    it("answers the note a create would land, writes nothing, and is what the delivery writes", async () => {
      const folder = await open({ frontmatter: "full" });
      const each = delivery({
        arguments: { directory: "inbox", filename: "a-thought.md" },
        tags: ["kind/quote"],
      });

      const shown = await textOf(await folder.preview(each));

      expect(await folder.files()).toEqual([]);
      expect(shown.mediaType).toBe("text/markdown");
      expect(shown.text).toContain("a thought");
      expect(shown.text).toContain("- 'kind/quote'");

      const outcome = await folder.deliver(each);
      expect((await outputOf(outcome)).text).toBe(shown.text);
      expect(await folder.read("inbox/a-thought.md")).toBe(shown.text);
    });

    it("answers what an append would insert, leaving the note as it was", async () => {
      const folder = await open();
      await folder.write("log.md", "# Log\n\nyesterday\n");
      const each = delivery({
        capability: "append",
        arguments: { path: "log.md" },
      });

      const shown = await textOf(await folder.preview(each));

      expect(shown.text).toBe("a thought\n");
      expect(await folder.read("log.md")).toBe("# Log\n\nyesterday\n");
      expect((await outputOf(await folder.deliver(each))).text).toBe(
        shown.text,
      );
    });

    it("answers what an append first under a heading would insert", async () => {
      const folder = await open();
      await folder.write("todo.md", "## Todo\n\n* older\n");
      const each = delivery({
        capability: "append",
        arguments: {
          path: "todo.md",
          heading: "Todo",
          at: "first",
          conversion: "list-item",
        },
      });

      const shown = await textOf(await folder.preview(each));

      expect(shown.text).toBe("* a thought\n");
      expect((await outputOf(await folder.deliver(each))).text).toBe(
        shown.text,
      );
      expect(await folder.read("todo.md")).toBe(
        "## Todo\n\n* a thought\n* older\n",
      );
    });

    it("shows the whole note where the append would bring one into being", async () => {
      const folder = await open({ frontmatter: "full" });

      const shown = await textOf(
        await folder.preview(
          delivery({ capability: "append", arguments: { path: "log.md" } }),
        ),
      );

      expect(shown.text).toContain("id: 'item-1'");
      expect(await folder.files()).toEqual([]);
    });

    it("places no assets, and links them by the names they would land under", async () => {
      const folder = await open({ renderers: { [TEXT]: renderWithAssets } });
      const picture = deliveredAsset("image", "photo.png", bytes("png"));

      const shown = await textOf(
        await folder.preview(
          delivery({
            arguments: { directory: "", filename: "a.md" },
            assets: [picture],
          }),
        ),
      );

      expect(shown.text).toContain("photo-00000000.png");
      expect(await folder.files()).toEqual([]);
      expect(picture.opens()).toBe(0);
    });

    it("refuses a create whose name is taken, as a delivery would", async () => {
      const folder = await open();
      await folder.write("inbox/a.md", "theirs\n");

      await expect(
        folder.preview(
          delivery({ arguments: { directory: "inbox", filename: "a.md" } }),
        ),
      ).rejects.toThrow(new Rejected("inbox/a.md is already there"));
    });

    it("refuses where the folder it requires is not there, as a delivery would", async () => {
      const folder = await open();

      for (const each of [
        delivery({
          arguments: {
            directory: "inbox",
            filename: "a.md",
            folder: "require",
          },
        }),
        delivery({
          capability: "append",
          arguments: { path: "inbox/a.md", folder: "require" },
        }),
        delivery({
          capability: "create-or-append",
          arguments: { path: "inbox/", folder: "require" },
        }),
      ]) {
        await expect(folder.preview(each)).rejects.toThrow(
          new Rejected("inbox/ is missing"),
        );
      }
    });

    it("refuses a path out of the root, as a delivery would", async () => {
      const folder = await open();

      await expect(
        folder.preview(
          delivery({ capability: "append", arguments: { path: "../out.md" } }),
        ),
      ).rejects.toThrow(Rejected);
    });
  });
}
