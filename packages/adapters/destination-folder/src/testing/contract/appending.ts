import { describe, expect, it } from "vitest";

import { delivery } from "../builders";
import type { FolderFixture } from "../folder";
import { meanwhile, opener } from "./support";

const lines = (...each: string[]) => each.join("\n");

export function appending(fixture: FolderFixture): void {
  const open = opener(fixture);

  describe("appending to a note", () => {
    it("brings the note into being where it is missing, frontmatter and all", async () => {
      const folder = await open({ frontmatter: "full" });

      const outcome = await folder.deliver(
        delivery({
          capability: "append",
          arguments: { path: "daily/2026-08-11.md", heading: "Notes" },
        }),
      );

      expect(outcome).toMatchObject({ pointer: "daily/2026-08-11.md" });
      const written = await folder.read("daily/2026-08-11.md");
      expect(written).toContain("id: 'item-1'");
      expect(written).toContain("## Notes\n\na thought\n");
    });

    it("lands under an existing heading and leaves the rest alone", async () => {
      const folder = await open();
      await folder.write(
        "daily.md",
        lines(
          "# Monday",
          "",
          "## Notes",
          "",
          "an earlier line",
          "",
          "## Later",
          "",
          "after",
          "",
        ),
      );

      await folder.deliver(
        delivery({
          capability: "append",
          arguments: { path: "daily.md", heading: "Notes" },
        }),
      );

      expect(await folder.read("daily.md")).toBe(
        lines(
          "# Monday",
          "",
          "## Notes",
          "",
          "an earlier line",
          "",
          "a thought",
          "",
          "## Later",
          "",
          "after",
          "",
        ),
      );
    });

    it("lands first under a heading, opening the list there", async () => {
      const folder = await open();
      await folder.write(
        "todo.md",
        lines("## Todo", "", "- [ ] older", "", "## Later", "", "after", ""),
      );

      for (const capability of ["append", "create-or-append"]) {
        await folder.deliver(
          delivery({
            capability,
            content: { text: capability },
            arguments: {
              path: "todo.md",
              heading: "Todo",
              at: "first",
              conversion: "list-item",
            },
          }),
        );
      }

      expect(await folder.read("todo.md")).toBe(
        lines(
          "## Todo",
          "",
          "- create-or-append",
          "- append",
          "- [ ] older",
          "",
          "## Later",
          "",
          "after",
          "",
        ),
      );
    });

    it("lands at the top of a note where no heading is named, below its frontmatter", async () => {
      const folder = await open();
      await folder.write("log.md", '---\nid: "x"\n---\n\nyesterday\n');

      await folder.deliver(
        delivery({
          capability: "append",
          arguments: { path: "log.md", at: "first" },
        }),
      );

      expect(await folder.read("log.md")).toBe(
        '---\nid: "x"\n---\n\na thought\n\nyesterday\n',
      );
    });

    it("carries no frontmatter into a note that was already there", async () => {
      const folder = await open({ frontmatter: "full" });
      await folder.write("daily.md", "# Monday\n");

      await folder.deliver(
        delivery({ capability: "append", arguments: { path: "daily.md" } }),
      );

      expect(await folder.read("daily.md")).toBe("# Monday\n\na thought\n");
    });

    it("writes the heading itself when the note has none", async () => {
      const folder = await open();
      await folder.write("daily.md", "# Monday\n");

      await folder.deliver(
        delivery({
          capability: "append",
          arguments: { path: "daily.md", heading: "Captured" },
        }),
      );

      expect(await folder.read("daily.md")).toBe(
        "# Monday\n\n## Captured\n\na thought\n",
      );
    });

    it("refuses where a folder stands in the note's place", async () => {
      const folder = await open();
      await folder.makeFolder("daily.md");

      expect(
        await folder.deliver(
          delivery({ capability: "append", arguments: { path: "daily.md" } }),
        ),
      ).toEqual({
        kind: "rejected",
        detail: "daily.md is a folder, not a note",
      });
    });

    it("refuses arguments that are not an append argument set", async () => {
      const folder = await open();

      expect(
        await folder.deliver(
          delivery({ capability: "append", arguments: { path: 5 } }),
        ),
      ).toEqual({
        kind: "rejected",
        detail: "that is not an append argument set",
      });
    });
  });

  describe("a note somebody else writes while a delivery is under way", () => {
    const appended = (assets: ReturnType<typeof meanwhile>[] = []) =>
      delivery({
        capability: "append",
        arguments: { path: "daily.md", heading: "Notes" },
        assets,
      });

    it("is not overwritten: the note is read again, and lands on what they wrote", async () => {
      const folder = await open();
      await folder.write("daily.md", "## Notes\n\nmine\n");

      const photo = meanwhile(() =>
        folder.write("daily.md", "## Notes\n\nmine, edited\n"),
      );
      const outcome = await folder.deliver(appended([photo]));

      expect(outcome).toMatchObject({ kind: "delivered", pointer: "daily.md" });
      expect(await folder.read("daily.md")).toBe(
        "## Notes\n\nmine, edited\n\na thought\n",
      );
      expect(photo.opens()).toBe(1);
    });

    it("is not overwritten where it appeared after the delivery found none", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        appended([meanwhile(() => folder.write("daily.md", "theirs\n"))]),
      );

      expect(outcome).toMatchObject({ kind: "delivered", pointer: "daily.md" });
      expect(await folder.read("daily.md")).toMatch(/^theirs\n/);
      expect(await folder.read("daily.md")).toContain("a thought\n");
    });
  });

  describe("a folder a delivery requires", () => {
    it("writes as ever where the folder is there", async () => {
      const folder = await open();
      await folder.makeFolder("research");

      expect(
        await folder.deliver(
          delivery({
            arguments: {
              directory: "research",
              filename: "2026-09-05.md",
              folder: "require",
            },
          }),
        ),
      ).toMatchObject({ kind: "delivered" });
    });

    it("is rejected where it is not, names the folder, and writes nothing", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        delivery({
          arguments: {
            directory: "research/2026",
            filename: "a-thought.md",
            folder: "require",
          },
        }),
      );

      expect(outcome).toEqual({
        kind: "rejected",
        detail: "research/2026/ is missing",
      });
      expect(await folder.files()).toEqual([]);
    });

    it("makes it where the arguments say nothing", async () => {
      const folder = await open();

      expect(
        await folder.deliver(
          delivery({ arguments: { directory: "research/2026" } }),
        ),
      ).toMatchObject({ kind: "delivered" });
      expect(await folder.files()).toHaveLength(1);
    });

    it("requires the folder of an append too, and of a create-or-append", async () => {
      const folder = await open();

      for (const capability of ["append", "create-or-append"]) {
        expect(
          await folder.deliver(
            delivery({
              capability,
              arguments: { path: "journal/2026-09.md", folder: "require" },
            }),
          ),
        ).toEqual({ kind: "rejected", detail: "journal/ is missing" });
      }
    });

    it("requires the folder a derived name goes in", async () => {
      const folder = await open();

      expect(
        await folder.deliver(
          delivery({
            capability: "create-or-append",
            arguments: { path: "journal/", folder: "require" },
          }),
        ),
      ).toEqual({ kind: "rejected", detail: "journal/ is missing" });
    });
  });
}
