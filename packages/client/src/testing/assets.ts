import type { Item } from "#api/types";
import { anItem, routeOf } from "./pool";
import { json, type Handler } from "./transport";

export const file = () =>
  new File([new Uint8Array([1, 2, 3])], "a photo.png", { type: "image/png" });

/** A file the platform hands over and then cannot read — one that moved, or went. */
export const unreadable = () =>
  Object.assign(file(), {
    arrayBuffer: () => Promise.reject(new Error("that file is not there")),
  }) as File;

export const WEB = "web";

/** A pool that remembers what it was given, so a replay can be told from a second upload. */
export function aPool() {
  const assets: string[] = [];
  const captures: string[] = [];

  const handler: Handler = async (request) => {
    const route = routeOf(request);

    if (request.method === "PUT") {
      const id = route.slice("PUT /v1/assets/".length);
      const held = assets.includes(id);
      if (!held) assets.push(id);

      return json(held ? 200 : 201, {
        id,
        filename: "a photo.png",
        mime: "image/png",
        blob: "sha-256:whatever",
        bytes: 3,
      });
    }

    const body = (await request.json()) as {
      id: string;
      payload: Item["payload"];
    };
    captures.push(body.id);
    // The payload back as it was sent, with the assets it names resolved: what
    // an attachment is, is the pool's answer and not the envelope's.
    return json(201, {
      kind: "captured",
      item: anItem(body.id, {
        payload: body.payload,
        ...(body.payload.assets.length === 0
          ? {}
          : {
              assets: body.payload.assets.map((reference) => ({
                id: reference.asset,
                filename: "a photo.png",
                mime: "image/png",
                blob: "sha-256:whatever",
                bytes: 3,
              })),
            }),
      }),
      matchedOn: "id",
    });
  };

  return { assets, captures, handler };
}

export function aPicture(asset: string) {
  return anItem("one", {
    payload: {
      type: "note",
      content: {},
      metadata: {},
      assets: [{ slot: "image", asset }],
    },
    assets: [
      {
        id: asset,
        filename: "a photo.png",
        mime: "image/png",
        blob: "sha-256:whatever",
        bytes: 3,
      },
    ],
  });
}
