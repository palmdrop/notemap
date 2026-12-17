import { describe, expect, it } from "vitest";

import { bytes, deliveredAsset, delivery, IMAGE } from "../builders";
import type { FolderFixture } from "../folder";
import { opener, renderWithAssets } from "./support";

const ONE = "a".repeat(64);
const TWO = "b".repeat(64);

export function assets(fixture: FolderFixture): void {
  const open = opener(fixture);
  const withAssets = () => open({ renderers: { [IMAGE]: renderWithAssets } });

  describe("assets", () => {
    it("land beside the note, named for the upload and for what is in them", async () => {
      const folder = await withAssets();

      await folder.deliver(
        delivery({
          type: IMAGE,
          arguments: { directory: "inbox", filename: "a.md" },
          assets: [deliveredAsset("image", "photo.png", bytes("PNG"), ONE)],
        }),
      );

      expect(await folder.files()).toEqual([
        "inbox/a.md",
        "inbox/photo-aaaaaaaa.png",
      ]);
      expect(await folder.read("inbox/photo-aaaaaaaa.png")).toBe("PNG");
      expect(await folder.read("inbox/a.md")).toContain(
        "![](photo-aaaaaaaa.png)",
      );
    });

    it("tells two sharing one uploaded name apart by their content", async () => {
      const folder = await withAssets();

      await folder.deliver(
        delivery({
          type: IMAGE,
          arguments: { directory: "", filename: "a.md" },
          assets: [
            deliveredAsset("one", "photo.png", bytes("first"), ONE),
            deliveredAsset("two", "photo.png", bytes("second"), TWO),
          ],
        }),
      );

      expect(await folder.files()).toEqual([
        "a.md",
        "photo-aaaaaaaa.png",
        "photo-bbbbbbbb.png",
      ]);
      expect(await folder.read("photo-aaaaaaaa.png")).toBe("first");
      expect(await folder.read("photo-bbbbbbbb.png")).toBe("second");
    });

    it("writes beside a name the vault already had rather than over it", async () => {
      const folder = await withAssets();
      await folder.write("photo.png", "theirs");

      await folder.deliver(
        delivery({
          type: IMAGE,
          arguments: { directory: "", filename: "a.md" },
          assets: [deliveredAsset("one", "photo.png", bytes("ours"), ONE)],
        }),
      );

      expect(await folder.read("photo.png")).toBe("theirs");
      expect(await folder.read("photo-aaaaaaaa.png")).toBe("ours");
    });

    /** A delivery retried after its assets landed and its note did not. */
    it("lands on the copy a previous attempt already wrote", async () => {
      const folder = await withAssets();
      await folder.write("photo-aaaaaaaa.png", "ours");

      const outcome = await folder.deliver(
        delivery({
          type: IMAGE,
          arguments: { directory: "", filename: "a.md" },
          assets: [deliveredAsset("one", "photo.png", bytes("ours"), ONE)],
          attempt: 2,
        }),
      );

      expect(outcome).toMatchObject({ kind: "delivered" });
      expect(await folder.files()).toEqual(["a.md", "photo-aaaaaaaa.png"]);
    });

    it("links an asset whose name has spaces so the link still resolves", async () => {
      const folder = await withAssets();

      await folder.deliver(
        delivery({
          type: IMAGE,
          arguments: { directory: "", filename: "a.md" },
          assets: [
            deliveredAsset("one", "Screenshot 2026-08-14.png", bytes("ours")),
          ],
        }),
      );

      expect(await folder.read("a.md")).toContain(
        "![](<Screenshot 2026-08-14-00000000.png>)",
      );
    });

    it("flattens an asset filename that is a path out of the destination", async () => {
      const folder = await withAssets();

      await folder.deliver(
        delivery({
          type: IMAGE,
          arguments: { directory: "", filename: "a.md" },
          assets: [
            deliveredAsset("one", "../../authorized_keys", bytes("ours")),
          ],
        }),
      );

      expect(await folder.files()).toEqual([
        "a.md",
        "authorized_keys-00000000",
      ]);
    });

    it("opens no stream for a delivery carrying no assets", async () => {
      const folder = await open();
      const unread = deliveredAsset("image", "photo.png", bytes("PNG"));

      await folder.deliver(
        delivery({ arguments: { directory: "", filename: "a.md" } }),
      );

      expect(unread.opens()).toBe(0);
    });

    it("round-trips bytes that are not valid UTF-8", async () => {
      const folder = await withAssets();
      const raw = new Uint8Array([0xff, 0xfe, 0x00, 0x41]);

      await folder.deliver(
        delivery({
          type: IMAGE,
          arguments: { directory: "", filename: "a.md" },
          assets: [deliveredAsset("one", "raw.bin", raw)],
        }),
      );

      expect(await folder.bytesOf("raw-00000000.bin")).toEqual(raw);
    });

    it("puts an asset beside a note being appended to as well", async () => {
      const folder = await withAssets();
      await folder.write("notes/log.md", "# Log\n");

      await folder.deliver(
        delivery({
          type: IMAGE,
          capability: "append",
          arguments: { path: "notes/log.md" },
          assets: [deliveredAsset("one", "photo.png", bytes("PNG"), ONE)],
        }),
      );

      expect(await folder.files()).toEqual([
        "notes/log.md",
        "notes/photo-aaaaaaaa.png",
      ]);
      expect(await folder.read("notes/log.md")).toBe(
        "# Log\n\n![](photo-aaaaaaaa.png)\n",
      );
    });
  });
}
