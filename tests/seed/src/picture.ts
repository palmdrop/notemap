import { crc32, deflateSync } from "node:zlib";

/** A picture's size, in pixels. */
export type Size = { readonly width: number; readonly height: number };

type Rgb = readonly [number, number, number];

const SKIES: readonly (readonly [Rgb, Rgb, Rgb])[] = [
  [
    [244, 196, 150],
    [120, 150, 190],
    [52, 70, 60],
  ],
  [
    [200, 222, 236],
    [236, 232, 214],
    [96, 110, 84],
  ],
  [
    [62, 70, 112],
    [228, 140, 110],
    [40, 36, 52],
  ],
  [
    [226, 230, 232],
    [168, 182, 196],
    [110, 118, 126],
  ],
];

const mix = (from: number, to: number, by: number) =>
  Math.round(from + (to - from) * by);

/**
 * A landscape, drawn rather than shipped: a sky fading to its horizon and two
 * ridges of hills. `seed` picks the palette and the ridges, so the same seed
 * draws the same picture.
 */
export function picture(
  { width, height }: Size,
  seed: number,
): Uint8Array<ArrayBuffer> {
  const [top, horizon, land] = SKIES[seed % SKIES.length] ?? SKIES[0]!;
  const ridge = (x: number, layer: number) =>
    height *
    (0.55 +
      layer * 0.12 +
      0.06 * Math.sin((x / width) * Math.PI * (2 + layer) + seed + layer) +
      0.025 * Math.sin((x / width) * Math.PI * (7 + (seed % 5)) + layer * 3));

  const stride = 1 + width * 3;
  const raw = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * stride;
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const far = ridge(x, 0);
      const near = ridge(x, 1);
      let colour: Rgb;
      if (y >= near) {
        colour = land;
      } else if (y >= far) {
        colour = [
          mix(land[0], horizon[0], 0.45),
          mix(land[1], horizon[1], 0.45),
          mix(land[2], horizon[2], 0.45),
        ];
      } else {
        const by = y / far;
        colour = [
          mix(top[0], horizon[0], by),
          mix(top[1], horizon[1], by),
          mix(top[2], horizon[2], by),
        ];
      }
      raw.set(colour, row + 1 + x * 3);
    }
  }

  return png(width, height, raw);
}

function png(
  width: number,
  height: number,
  raw: Uint8Array,
): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 2, 0, 0, 0], 8);

  return concat([
    Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", new Uint8Array(0)),
  ]);
}

function chunk(type: string, data: Uint8Array): Uint8Array<ArrayBuffer> {
  const typed = concat([new TextEncoder().encode(type), data]);
  const out = new Uint8Array(8 + data.length + 4);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(typed, 4);
  view.setUint32(8 + data.length, crc32(typed));
  return out;
}

function concat(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, one) => sum + one.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
