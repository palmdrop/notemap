import { crc32, inflateSync } from "node:zlib";

import { expect, it } from "vitest";

import { picture } from "./picture.ts";

/** The rows of an 8-bit RGB PNG whose rows are all unfiltered, as `picture` writes them, refusing a chunk that fails its CRC. */
function rowsOf(png: Uint8Array): { width: number; rows: Uint8Array[] } {
  const view = new DataView(png.buffer, png.byteOffset);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  let at = 8;
  const data: Uint8Array[] = [];
  while (at < png.length) {
    const length = view.getUint32(at);
    const type = new TextDecoder().decode(png.subarray(at + 4, at + 8));
    if (
      crc32(png.subarray(at + 4, at + 8 + length)) !==
      view.getUint32(at + 8 + length)
    ) {
      throw new Error(`${type} fails its CRC`);
    }
    if (type === "IDAT") data.push(png.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = 1 + width * 3;
  if (raw.length !== stride * height) {
    throw new Error(`${raw.length} bytes of pixels, not ${stride * height}`);
  }
  return {
    width,
    rows: Array.from({ length: height }, (_, y) =>
      raw.subarray(y * stride + 1, (y + 1) * stride),
    ),
  };
}

it("draws a picture the size it is asked for", () => {
  const { width, rows } = rowsOf(picture({ width: 64, height: 48 }, 3));
  expect([width, rows.length]).toEqual([64, 48]);
});

it.each([0, 7, 102, 113])(
  "draws the near ridge as a hill rather than a saw, whatever the seed (%i)",
  (seed) => {
    const { width, rows } = rowsOf(picture({ width: 640, height: 480 }, seed));
    const bottom = rows.at(-1)!;
    const isLand = (row: Uint8Array, x: number) =>
      row[x * 3] === bottom[x * 3] &&
      row[x * 3 + 1] === bottom[x * 3 + 1] &&
      row[x * 3 + 2] === bottom[x * 3 + 2];
    const ridge = Array.from({ length: width }, (_, x) =>
      rows.findIndex((row) => isLand(row, x)),
    );

    const steepest = Math.max(
      ...ridge.slice(1).map((y, x) => Math.abs(y - (ridge[x] ?? y))),
    );
    expect(steepest).toBeLessThanOrEqual(3);
  },
);
