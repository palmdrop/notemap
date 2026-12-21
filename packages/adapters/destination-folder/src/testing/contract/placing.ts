import { createHash } from "node:crypto";

import type { DeliveredAsset, Delivery } from "@notemap/core";
import { describe, expect, it } from "vitest";

import { bytes, deliveredAsset, delivery } from "../builders";
import type { FolderFixture } from "../folder";
import { delivered, opener, outputOf, textOf } from "./support";

/** An attachment whose blob is its real digest, as the pool's would be. */
function attachment(slot: string, filename: string, content: string) {
  const held = bytes(content);
  return deliveredAsset(
    slot,
    filename,
    held,
    createHash("sha256").update(held).digest("hex"),
  );
}

function placing(
  directory: string,
  attached: DeliveredAsset[],
  folder?: "create" | "require",
): Delivery {
  return delivery({
    capability: "place-assets",
    arguments: { directory, ...(folder === undefined ? {} : { folder }) },
    attached,
  });
}

export function placingAlone(fixture: FolderFixture): void {
  const open = opener(fixture);

  describe("placing a capture's attachments alone", () => {
    it("lands each under its uploaded name, making the folder, with no note beside it", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        placing("library", [
          attachment("000", "paper.pdf", "PDF"),
          attachment("001", "notes.txt", "TXT"),
        ]),
      );

      expect(await folder.files()).toEqual([
        "library/notes.txt",
        "library/paper.pdf",
      ]);
      expect(await folder.read("library/paper.pdf")).toBe("PDF");
      expect(delivered(outcome).pointer).toBe("library/");
      expect(await outputOf(outcome)).toEqual({
        mediaType: "text/plain",
        text: "library/paper.pdf\nlibrary/notes.txt\n",
      });
    });

    it("numbers past a file of the same name holding something else", async () => {
      const folder = await open();
      await folder.write("library/paper.pdf", "theirs");

      await folder.deliver(
        placing("library", [attachment("000", "paper.pdf", "ours")]),
      );

      expect(await folder.read("library/paper.pdf")).toBe("theirs");
      expect(await folder.read("library/paper-1.pdf")).toBe("ours");
    });

    it("numbers past a file of the same size holding other bytes", async () => {
      const folder = await open();
      await folder.write("library/paper.pdf", "xxxx");

      await folder.deliver(
        placing("library", [attachment("000", "paper.pdf", "ours")]),
      );

      expect(await folder.read("library/paper.pdf")).toBe("xxxx");
      expect(await folder.read("library/paper-1.pdf")).toBe("ours");
    });

    it("numbers past a folder holding the name", async () => {
      const folder = await open();
      await folder.makeFolder("library/paper.pdf");

      await folder.deliver(
        placing("library", [attachment("000", "paper.pdf", "ours")]),
      );

      expect(await folder.files()).toEqual(["library/paper-1.pdf"]);
    });

    it("writes nothing where the same bytes are already there, and says so", async () => {
      const folder = await open();
      await folder.write("library/paper.pdf", "ours");
      const paper = attachment("000", "paper.pdf", "ours");

      const outcome = await folder.deliver(placing("library", [paper]));

      expect(await folder.files()).toEqual(["library/paper.pdf"]);
      expect(paper.opens()).toBe(0);
      expect(delivered(outcome).output?.note).toBe(
        "already there: library/paper.pdf",
      );
    });

    /** The first attempt wrote `paper-1.pdf` and was never heard back from. */
    it("lands a retry on the copy the last attempt wrote", async () => {
      const folder = await open();
      await folder.write("library/paper.pdf", "theirs");
      const wanted = placing("library", [
        attachment("000", "paper.pdf", "ours"),
      ]);

      await folder.deliver(wanted);
      await folder.deliver(wanted);

      expect(await folder.files()).toEqual([
        "library/paper-1.pdf",
        "library/paper.pdf",
      ]);
    });

    it("lands bytes that are not text exactly", async () => {
      const folder = await open();
      const raw = new Uint8Array([0xff, 0xfe, 0x00, 0x41]);

      await folder.deliver(
        delivery({
          capability: "place-assets",
          arguments: { directory: "" },
          attached: [
            deliveredAsset(
              "000",
              "raw.bin",
              raw,
              createHash("sha256").update(raw).digest("hex"),
            ),
          ],
        }),
      );

      expect(await folder.bytesOf("raw.bin")).toEqual(raw);
    });

    it("places into the root itself, with no pointer", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        placing("", [attachment("000", "paper.pdf", "PDF")]),
      );

      expect(await folder.files()).toEqual(["paper.pdf"]);
      expect(delivered(outcome)).not.toHaveProperty("pointer");
    });

    it("leaves out an asset only an artifact references", async () => {
      const folder = await open();

      await folder.deliver(
        delivery({
          capability: "place-assets",
          arguments: { directory: "library" },
          attached: [attachment("000", "paper.pdf", "PDF")],
          assets: [attachment("100", "transcript.txt", "words")],
        }),
      );

      expect(await folder.files()).toEqual(["library/paper.pdf"]);
    });

    it("is rejected for a capture with no attachments", async () => {
      const folder = await open();

      expect(await folder.deliver(placing("library", []))).toEqual({
        kind: "rejected",
        detail: "this capture has no attachments to place",
      });
      expect(await folder.files()).toEqual([]);
    });

    it("is rejected where the folder it requires is not there", async () => {
      const folder = await open();

      const outcome = await folder.deliver(
        placing("library", [attachment("000", "paper.pdf", "PDF")], "require"),
      );

      expect(outcome).toEqual({
        kind: "rejected",
        detail: "library/ is missing",
      });
      expect(await folder.files()).toEqual([]);
    });

    it("is rejected where a file stands in the folder's place", async () => {
      const folder = await open();
      await folder.write("library", "a note\n");

      const outcome = await folder.deliver(
        placing("library", [attachment("000", "paper.pdf", "PDF")]),
      );

      expect(outcome).toEqual({
        kind: "rejected",
        detail: "library is not a folder",
      });
      expect(await folder.files()).toEqual(["library"]);
    });

    it("places into a folder it requires that is there", async () => {
      const folder = await open();
      await folder.makeFolder("library");

      expect(
        await folder.deliver(
          placing(
            "library",
            [attachment("000", "paper.pdf", "PDF")],
            "require",
          ),
        ),
      ).toMatchObject({ kind: "delivered" });
    });

    it("refuses arguments that are not a place-assets argument set", async () => {
      const folder = await open();

      expect(
        await folder.deliver(
          delivery({
            capability: "place-assets",
            arguments: { directory: 5 },
            attached: [attachment("000", "paper.pdf", "PDF")],
          }),
        ),
      ).toEqual({
        kind: "rejected",
        detail: "that is not a place-assets argument set",
      });
    });

    it("refuses a folder outside the root", async () => {
      const folder = await open();

      expect(
        await folder.deliver(
          placing("../elsewhere", [attachment("000", "paper.pdf", "PDF")]),
        ),
      ).toMatchObject({ kind: "rejected" });
    });

    it("is retried where a name is taken between the walk and the write", async () => {
      const folder = await open();
      await folder.makeFolder("library");
      const paper = attachment("000", "paper.pdf", "ours");
      const contested = {
        ...paper,
        open: async (signal?: AbortSignal) => {
          await folder.write("library/paper.pdf", "theirs");
          return paper.open(signal);
        },
      };

      expect(await folder.deliver(placing("library", [contested]))).toEqual({
        kind: "unreachable",
        detail: "paper.pdf appeared while the attachments were being placed",
      });
      expect(await folder.read("library/paper.pdf")).toBe("theirs");
    });

    it("previews a file of the same size as these bytes, without reading it", async () => {
      const folder = await open();
      await folder.write("library/paper.pdf", "xxxx");

      const shown = await folder.preview(
        placing("library", [attachment("000", "paper.pdf", "ours")]),
      );

      expect((await textOf(shown)).text).toBe("library/paper.pdf\n");
    });

    it("previews the paths it would choose, and writes nothing", async () => {
      const folder = await open();
      await folder.write("library/paper.pdf", "theirs");

      const shown = await folder.preview(
        placing("library", [attachment("000", "paper.pdf", "ours")]),
      );

      expect(await textOf(shown)).toEqual({
        mediaType: "text/plain",
        text: "library/paper-1.pdf\n",
      });
      expect(await folder.files()).toEqual(["library/paper.pdf"]);
    });
  });
}
