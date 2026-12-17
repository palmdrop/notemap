import type { JsonObject } from "@notemap/core";
import { describe, expect, it } from "vitest";

import { bytes, deliveredAsset, delivery } from "../builders";
import type { FolderFixture } from "../folder";
import { meanwhile, opener, outputOf, textOf, unlessUnmet } from "./support";

const asked = (
  args: JsonObject,
  attempt = 1,
  assets: ReturnType<typeof deliveredAsset>[] = [],
) =>
  delivery({
    capability: "create-or-append",
    arguments: args,
    attempt,
    assets,
  });

export function deciding(fixture: FolderFixture): void {
  const open = opener(fixture);
  const row = unlessUnmet(fixture);

  describe("creating or appending, decided here", () => {
    it("creates the note when it is not there", async () => {
      const folder = await open({ frontmatter: "full" });

      const outcome = await folder.deliver(
        asked({ path: "notes/decisions.md" }),
      );

      expect(outcome).toMatchObject({ pointer: "notes/decisions.md" });
      const written = await folder.read("notes/decisions.md");
      expect(written).toContain("id: 'item-1'");
      expect(written).toContain("a thought");
    });

    it("appends to the note when it is already there", async () => {
      const folder = await open();
      await folder.write("decisions.md", "an earlier line\n");

      const outcome = await folder.deliver(asked({ path: "decisions.md" }));

      expect(outcome).toMatchObject({ pointer: "decisions.md" });
      expect(await folder.read("decisions.md")).toBe(
        "an earlier line\n\na thought\n",
      );
    });

    it("makes a folder that is not there", async () => {
      const folder = await open();

      await folder.deliver(asked({ path: "projects/notemap/drafts/a.md" }));

      expect(await folder.files()).toEqual(["projects/notemap/drafts/a.md"]);
    });

    it("derives the filename from a path that ends in a slash", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        delivery({
          capability: "create-or-append",
          arguments: { path: "drafts/" },
          content: { text: "Read: Borges — Ficciones\nand then the rest" },
        }),
      );

      expect(outcome).toMatchObject({
        pointer: "drafts/read-borges-ficciones.md",
      });
    });

    it("derives into the root when the path is empty", async () => {
      const folder = await open();

      expect(
        await folder.deliver(
          delivery({
            capability: "create-or-append",
            arguments: { path: "" },
            content: { count: 4 },
          }),
        ),
      ).toMatchObject({ pointer: "item-1.md" });
    });

    it("never appends to a derived name that is taken", async () => {
      const folder = await open();
      await folder.write("drafts/a-thought.md", "theirs\n");
      await folder.write("drafts/a-thought-1.md", "also theirs\n");

      const outcome = await folder.deliver(asked({ path: "drafts/" }));

      expect(outcome).toMatchObject({ pointer: "drafts/a-thought-2.md" });
      expect(await folder.read("drafts/a-thought.md")).toBe("theirs\n");
      expect(await folder.read("drafts/a-thought-2.md")).toBe("a thought\n");
    });

    it("passes over a folder holding the derived name", async () => {
      const folder = await open();
      await folder.makeFolder("drafts/a-thought.md");

      expect(await folder.deliver(asked({ path: "drafts/" }))).toMatchObject({
        pointer: "drafts/a-thought-1.md",
      });
    });

    /** An attempt whose write landed but whose answer was lost is retried. */
    it("lands on its own note where an earlier attempt wrote it", async () => {
      const folder = await open();

      await folder.deliver(asked({ path: "drafts/" }));
      const again = await folder.deliver(asked({ path: "drafts/" }, 2));

      expect(again).toMatchObject({ pointer: "drafts/a-thought.md" });
      expect(await outputOf(again)).toMatchObject({ text: "a thought\n" });
      expect(await folder.files()).toEqual(["drafts/a-thought.md"]);
      expect(await folder.read("drafts/a-thought.md")).toBe("a thought\n");
    });

    row(
      "writes nothing, assets included, where a retry finds its own note",
      async () => {
        const folder = await open();
        const photo = () => deliveredAsset("photo", "photo.png", bytes("PNG"));
        await folder.deliver(asked({ path: "drafts/" }, 1, [photo()]));

        const again = photo();
        const outcome = await folder.deliver(
          asked({ path: "drafts/" }, 2, [again]),
        );

        expect(outcome).toMatchObject({ pointer: "drafts/a-thought.md" });
        expect(again.opens()).toBe(0);
      },
    );

    row(
      "moves on where the derived name is taken between the read and the write",
      async () => {
        const folder = await open();

        const outcome = await folder.deliver(
          asked({ path: "drafts/" }, 1, [
            meanwhile(() => folder.write("drafts/a-thought.md", "theirs\n")),
          ]),
        );

        expect(outcome).toMatchObject({
          kind: "delivered",
          pointer: "drafts/a-thought-1.md",
        });
        expect(await folder.read("drafts/a-thought.md")).toBe("theirs\n");
        expect(await folder.read("drafts/a-thought-1.md")).toBe("a thought\n");
      },
    );

    /** With frontmatter off, two captures saying the same words write the same bytes. */
    it("gives a second capture saying the same words a note of its own", async () => {
      const folder = await open();

      await folder.deliver(asked({ path: "drafts/" }));
      const second = await folder.deliver(asked({ path: "drafts/" }));

      expect(second).toMatchObject({ pointer: "drafts/a-thought-1.md" });
      expect(await folder.files()).toEqual([
        "drafts/a-thought-1.md",
        "drafts/a-thought.md",
      ]);
    });

    it("still appends to a name that was typed", async () => {
      const folder = await open();
      await folder.write("drafts/a-thought.md", "theirs\n");

      const outcome = await folder.deliver(
        asked({ path: "drafts/a-thought.md" }),
      );

      expect(outcome).toMatchObject({ pointer: "drafts/a-thought.md" });
      expect(await folder.files()).toEqual(["drafts/a-thought.md"]);
    });

    it("previews a new note where the derived name is taken", async () => {
      const folder = await open();
      await folder.write("drafts/a-thought.md", "theirs\n");

      const previewed = await textOf(
        await folder.preview(asked({ path: "drafts/" })),
      );

      expect(previewed.text).toBe("a thought\n");
    });

    /** Without the slash there is nothing to tell a new folder from an extensionless note. */
    it("reads the same name without a slash as the note itself", async () => {
      const folder = await open();

      await folder.deliver(asked({ path: "drafts" }));

      expect(await folder.files()).toEqual(["drafts"]);
    });

    it("inserts under a heading that is already in the note", async () => {
      const folder = await open();
      await folder.write(
        "daily.md",
        [
          "## Notes",
          "",
          "an earlier line",
          "",
          "## Later",
          "",
          "after",
          "",
        ].join("\n"),
      );

      await folder.deliver(asked({ path: "daily.md", heading: "Notes" }));

      expect(await folder.read("daily.md")).toBe(
        [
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
        ].join("\n"),
      );
    });

    it("writes the heading itself when the note is new", async () => {
      const folder = await open();

      await folder.deliver(asked({ path: "daily.md", heading: "Notes" }));

      expect(await folder.read("daily.md")).toContain(
        "## Notes\n\na thought\n",
      );
    });

    it("writes the heading into a note it derives a name for", async () => {
      const folder = await open();

      await folder.deliver(asked({ path: "drafts/", heading: "Notes" }));

      expect(await folder.read("drafts/a-thought.md")).toBe(
        "## Notes\n\na thought\n",
      );
    });

    it("refuses arguments that are not a create-or-append argument set", async () => {
      const folder = await open();

      expect(await folder.deliver(asked({ path: 5 }))).toEqual({
        kind: "rejected",
        detail: "that is not a create-or-append argument set",
      });
    });
  });

  describe("a delivery converted to one item", () => {
    it("joins the list under the heading as a task", async () => {
      const folder = await open();
      await folder.write(
        "todo.md",
        "# Todo\n\n## Templates\n\n- [ ] older\n\n## Later\n",
      );

      const outcome = await folder.deliver(
        asked({ path: "todo.md", heading: "Templates", conversion: "task" }),
      );

      expect(await outputOf(outcome)).toMatchObject({
        text: "- [ ] a thought\n",
      });
      expect(await folder.read("todo.md")).toBe(
        "# Todo\n\n## Templates\n\n- [ ] older\n- [ ] a thought\n\n## Later\n",
      );
    });

    it("previews what it delivers", async () => {
      const folder = await open();
      await folder.write("todo.md", "## Templates\n");
      const each = asked({
        path: "todo.md",
        heading: "Templates",
        conversion: "list-item",
      });

      const previewed = await textOf(await folder.preview(each));
      const outcome = await folder.deliver(each);

      expect(previewed.text).toBe("- a thought\n");
      expect(await outputOf(outcome)).toEqual(previewed);
    });

    it("takes the bullet of the list it joins, in what it writes and in what it says it would", async () => {
      const folder = await open();
      await folder.write("todo.md", "## Templates\n\n* older\n");
      const each = asked({
        path: "todo.md",
        heading: "Templates",
        conversion: "task",
      });

      const previewed = await textOf(await folder.preview(each));
      const outcome = await folder.deliver(each);

      expect(previewed.text).toBe("* [ ] a thought\n");
      expect(await outputOf(outcome)).toEqual(previewed);
      expect(await folder.read("todo.md")).toBe(
        "## Templates\n\n* older\n* [ ] a thought\n",
      );
    });

    it("writes no frontmatter into a note it brings into being, whatever was asked", async () => {
      const folder = await open({ frontmatter: "full" });

      await folder.deliver(
        asked({ path: "todo.md", conversion: "task", frontmatter: "full" }),
      );

      expect(await folder.read("todo.md")).toBe("- [ ] a thought\n");
    });

    it("rejects a conversion this kind does not publish", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        asked({ path: "todo.md", conversion: "haiku" }),
      );

      expect(outcome).toMatchObject({ kind: "rejected" });
      expect(await folder.files()).toEqual([]);
    });
  });
}
