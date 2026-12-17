import type { FrontmatterMode } from "@notemap/output-markdown";
import { describe, expect, it } from "vitest";

import { delivery } from "../builders";
import type { FolderFixture } from "../folder";
import { delivered, opener, outputOf } from "./support";

export function rendering(fixture: FolderFixture): void {
  const open = opener(fixture);

  describe("where a note carries its tags", () => {
    const wrote = async (
      settings: { frontmatter?: FrontmatterMode; hashtags?: boolean },
      args: Record<string, string | boolean> = {},
    ) => {
      const folder = await open(settings);
      const outcome = await folder.deliver(
        delivery({
          arguments: { directory: "", filename: "a.md", ...args },
          tags: ["quote", "project/fiction-a"],
        }),
      );
      return { file: (await folder.read("a.md")) ?? "", outcome };
    };

    it("puts them in the frontmatter where the destination never said", async () => {
      const { file } = await wrote({ frontmatter: "full" });

      expect(file).toContain("tags:\n  - 'quote'");
    });

    it("writes them at the foot of the note where it was asked for hashtags", async () => {
      const { file } = await wrote({ hashtags: true });

      expect(file).toBe("a thought\n\n#quote #project/fiction-a\n");
    });

    it("lets one capture override the destination", async () => {
      const { file } = await wrote({ hashtags: false }, { hashtags: true });

      expect(file).toContain("#quote");
    });

    it("keeps the hashtags on a note that writes no frontmatter", async () => {
      const { file } = await wrote({ frontmatter: "none", hashtags: true });

      expect(file).toBe("a thought\n\n#quote #project/fiction-a\n");
    });

    it("confesses nothing where the settings left the tags out, or where the note carried them", async () => {
      for (const settings of [
        { frontmatter: "none" as const },
        { hashtags: true },
      ]) {
        const { outcome } = await wrote(settings);
        expect(delivered(outcome).output?.note).toBeUndefined();
      }
    });

    it("leaves the tag that filed the item behind unless the delivery asks for it", async () => {
      const folder = await open({ hashtags: true });
      const filed = (args: Record<string, string | boolean>) =>
        delivery({
          arguments: { directory: "", filename: "a.md", ...args },
          tags: ["route/reading", "quote"],
        });

      await folder.deliver(filed({}));
      await folder.deliver(filed({ filename: "b.md", triggerTags: true }));

      expect(await folder.read("a.md")).toBe("a thought\n\n#quote\n");
      expect(await folder.read("b.md")).toBe(
        "a thought\n\n#route/reading #quote\n",
      );
    });
  });

  describe("how much provenance goes above a note", () => {
    const wrote = async (
      setting: FrontmatterMode | undefined,
      args: Record<string, string> = {},
    ) => {
      const folder = await open(
        setting === undefined ? {} : { frontmatter: setting },
      );
      const outcome = await folder.deliver(
        delivery({ arguments: { directory: "", filename: "a.md", ...args } }),
      );
      return { file: await folder.read("a.md"), outcome };
    };

    it("writes none where the destination never said", async () => {
      expect((await wrote(undefined)).file).toBe("a thought\n");
    });

    it("writes the block where the destination asked for one", async () => {
      expect((await wrote("full")).file).toContain("id: 'item-1'");
    });

    it("lets one capture override the destination, either way", async () => {
      expect((await wrote("none", { frontmatter: "full" })).file).toContain(
        "id: 'item-1'",
      );
      expect((await wrote("full", { frontmatter: "none" })).file).toBe(
        "a thought\n",
      );
    });

    it("says it wrote what it wrote", async () => {
      const { outcome } = await wrote(undefined);

      expect((await outputOf(outcome)).text).toBe("a thought\n");
    });
  });
}
