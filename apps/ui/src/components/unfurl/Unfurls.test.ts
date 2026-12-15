import { render, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import { json, refusal, routeOf } from "@notemap/client/testing";

import { online } from "$testing/dom";
import { asked, client, pool, sentUrls } from "$testing/pool";
import Unfurl from "./Unfurl.svelte";
import Unfurls from "./Unfurls.svelte";

type Answer = Response | Promise<Response>;

async function serving(
  unfurl: boolean | undefined,
  answers: Record<string, () => Answer> = {},
) {
  const transport = pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/settings") {
      return json(200, {
        values: unfurl === undefined ? [] : [{ name: "unfurl", value: unfurl }],
      });
    }
    if (route === "GET /v1/unfurl") {
      const url = new URL(request.url).searchParams.get("url") ?? "";
      return answers[url]?.() ?? json(200, { url, reached: false });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
  if (unfurl !== undefined) await client.settings.load();
  return transport;
}

const unfurls = () => asked().filter((route) => route === "GET /v1/unfurl");

const block = (said: string) =>
  screen.getByText(said).closest("[data-unfurl]") as HTMLElement;

test("draws what a link points at", async () => {
  await serving(true, {
    "https://a.example/post": () =>
      json(200, {
        url: "https://a.example/post",
        reached: true,
        title: "A post",
        description: "What it is about",
        image: "https://img.example/a.png",
        siteName: "A Site",
      }),
  });

  render(Unfurls, { text: "read https://a.example/post" });

  await screen.findByText("A post");
  expect(screen.getByText("What it is about")).toBeDefined();
  expect(screen.getByText("A Site")).toBeDefined();
  // Not a link: the address in the words is.
  expect(screen.getByText("A post").closest("a")).toBeNull();
  const image = block("A post").querySelector("img");
  expect(image?.getAttribute("src")).toBe("https://img.example/a.png");
  expect(image?.getAttribute("referrerpolicy")).toBe("no-referrer");
});

test("a linked preview follows only an http or https address", async () => {
  await serving(true, {
    "ftp://a.example/post": () =>
      json(200, {
        url: "ftp://a.example/post",
        reached: true,
        title: "A file",
      }),
    "https://a.example/post": () =>
      json(200, {
        url: "https://a.example/post",
        reached: true,
        title: "A post",
      }),
  });

  render(Unfurl, { url: "https://a.example/post", linked: true });
  render(Unfurl, { url: "ftp://a.example/post", linked: true });

  const followed = (await screen.findByText("A post")).closest("a");
  expect(followed?.getAttribute("href")).toBe("https://a.example/post");
  expect((await screen.findByText("A file")).closest("a")).toBeNull();
});

const folded = () =>
  vi.waitFor(() => {
    expect(document.querySelector("[data-unfurl]")).toBeNull();
  });

/** The link is still in the capture above; a block saying nothing about it is four lines of nothing. */
test("folds away where the page says nothing about itself", async () => {
  await serving(true, {
    "https://a.example/": () =>
      json(200, { url: "https://a.example/", reached: true }),
  });

  render(Unfurls, { text: "https://a.example/" });

  await vi.waitFor(() => expect(unfurls()).toHaveLength(1));
  await folded();
});

test("folds away where the page could not be reached", async () => {
  await serving(true);

  render(Unfurls, { text: "https://down.example/" });

  await vi.waitFor(() => expect(unfurls()).toHaveLength(1));
  await folded();
});

test("folds away where the daemon would not read it, and asks once however often it is drawn", async () => {
  await serving(true, {
    "http://10.0.0.1/": () =>
      refusal(422, "address-refused", { url: "http://10.0.0.1/" }),
  });

  const first = render(Unfurls, { text: "http://10.0.0.1/" });
  await vi.waitFor(() => expect(unfurls()).toHaveLength(1));
  await folded();
  first.unmount();
  render(Unfurls, { text: "http://10.0.0.1/" });

  await folded();
  expect(unfurls()).toHaveLength(1);
});

test("folds away while the daemon cannot be reached, and asks again after", async () => {
  const transport = await serving(true, {
    "https://a.example/": () =>
      json(200, { url: "https://a.example/", reached: true, title: "Back" }),
  });
  transport.unreachable(true);

  const first = render(Unfurls, { text: "https://a.example/" });
  await folded();
  first.unmount();

  transport.unreachable(false);
  render(Unfurls, { text: "https://a.example/" });
  await screen.findByText("Back");
});

test("reads the pool setting again when the daemon says it is off, and draws nothing", async () => {
  let unfurl = true;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/settings") {
      return json(200, { values: [{ name: "unfurl", value: unfurl }] });
    }
    return refusal(409, "unfurl-off", { setting: "unfurl" });
  });
  await client.settings.load();
  unfurl = false;

  render(Unfurls, { text: "https://a.example/" });

  await vi.waitFor(() => {
    expect(document.querySelector("[data-unfurl]")).toBeNull();
  });
  expect(screen.queryByText("out of reach")).toBeNull();
  expect(screen.queryByText("not read")).toBeNull();
});

test("holds the block's place while the answer is in flight, and keeps it after", async () => {
  let settle!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    settle = resolve;
  });
  await serving(true, { "https://a.example/": () => pending });

  render(Unfurls, { text: "https://a.example/" });

  await vi.waitFor(() => {
    expect(unfurls()).toHaveLength(1);
  });
  const asking = block("a.example");
  expect(asking.dataset["unfurl"]).toBe("asking");
  const reserved = asking.className;
  const words = asking.lastElementChild?.className;
  const picture = asking.querySelector("[data-picture]")?.className;
  expect(words).toContain("h-[calc(");
  expect(picture).toBeDefined();

  settle(
    json(200, { url: "https://a.example/", reached: true, title: "Arrived" }),
  );
  await screen.findByText("Arrived");
  const read = block("a.example");
  expect(read.dataset["unfurl"]).toBe("read");
  expect(read.className).toBe(reserved);
  // The words' room and the picture's are the same asking as read.
  expect(read.lastElementChild?.className).toBe(words);
  expect(read.querySelector("[data-picture]")?.className).toBe(picture);
});

test("draws one block per link in a note", async () => {
  await serving(true, {
    "https://a.example/": () =>
      json(200, { url: "https://a.example/", reached: true, title: "One" }),
    "https://b.example/": () =>
      json(200, { url: "https://b.example/", reached: true, title: "Two" }),
  });

  render(Unfurls, { text: "https://a.example/ and https://b.example/" });

  await screen.findByText("One");
  await screen.findByText("Two");
  expect(unfurls()).toHaveLength(2);
});

test("asks once for a link named twice, in one note or across two", async () => {
  await serving(true, {
    "https://a.example/": () =>
      json(200, { url: "https://a.example/", reached: true, title: "Once" }),
  });

  render(Unfurls, {
    text: "https://a.example/ then [again](https://a.example/)",
  });
  render(Unfurls, { text: "and elsewhere https://a.example/" });

  await vi.waitFor(() => {
    expect(screen.getAllByText("Once")).toHaveLength(2);
  });
  expect(unfurls()).toHaveLength(1);
  expect(new URL(sentUrls().at(-1) ?? "").searchParams.get("url")).toBe(
    "https://a.example/",
  );
});

test("asks nothing, and draws nothing, while the pool setting is off", async () => {
  await serving(false);

  render(Unfurls, { text: "https://a.example/" });

  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(unfurls()).toEqual([]);
  expect(document.querySelector("[data-unfurl]")).toBeNull();
});

test("asks nothing before the pool setting has been read", async () => {
  await serving(undefined);

  render(Unfurls, { text: "https://a.example/" });

  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(unfurls()).toEqual([]);
  expect(document.querySelector("[data-unfurl]")).toBeNull();
});

test("stands the asking mark inside the block while the daemon reads the link", async () => {
  let answer!: (response: Response) => void;
  await serving(true, {
    "https://a.example/post": () =>
      new Promise<Response>((resolve) => (answer = resolve)),
  });

  render(Unfurls, { text: "read https://a.example/post" });
  await vi.waitFor(() => {
    expect(unfurls()).toHaveLength(1);
  });
  expect(block("a.example").querySelector("[data-asking]")).not.toBeNull();

  answer(
    json(200, {
      url: "https://a.example/post",
      reached: true,
      title: "A post",
    }),
  );
  await screen.findByText("A post");
  expect(block("A post").querySelector("[data-asking]")).toBeNull();
});

test("draws a placeholder in the picture's room where the page offers none", async () => {
  await serving(true, {
    "https://a.example/post": () =>
      json(200, {
        url: "https://a.example/post",
        reached: true,
        title: "A post",
      }),
  });

  render(Unfurls, { text: "read https://a.example/post" });
  await screen.findByText("A post");

  const picture = block("A post").querySelector("[data-picture]");
  expect(picture?.querySelector("svg")).not.toBeNull();
  expect(picture?.querySelector("img")).toBeNull();
});

test("a picture that fails to load leaves the placeholder showing, in the same room", async () => {
  await serving(true, {
    "https://a.example/post": () =>
      json(200, {
        url: "https://a.example/post",
        reached: true,
        title: "A post",
        image: "https://img.example/gone.png",
      }),
  });

  render(Unfurls, { text: "read https://a.example/post" });
  await screen.findByText("A post");
  const picture = block("A post").querySelector("[data-picture]")!;
  const image = picture.querySelector("img")!;

  image.dispatchEvent(new Event("error"));

  expect(image.hasAttribute("data-loaded")).toBe(false);
  expect(image.className).toContain("opacity-0");
  expect(picture.querySelector("svg")).not.toBeNull();
});

test("a link already answered is drawn as read at once when drawn again, never asking first", async () => {
  await serving(true, {
    "https://a.example/": () =>
      json(200, { url: "https://a.example/", reached: true, title: "Held" }),
  });

  const first = render(Unfurls, { text: "https://a.example/" });
  await screen.findByText("Held");
  first.unmount();

  render(Unfurls, { text: "https://a.example/" });
  expect(block("Held").dataset["unfurl"]).toBe("read");
  expect(unfurls()).toHaveLength(1);
});

test("draws nothing and asks nothing offline, and draws once the pool answers again", async () => {
  await serving(true, {
    "https://a.example/post": () =>
      json(200, {
        url: "https://a.example/post",
        reached: true,
        title: "A post",
      }),
  });
  online(false);

  render(Unfurls, { text: "read https://a.example/post" });

  await Promise.resolve();
  expect(document.querySelector("[data-unfurl]")).toBeNull();
  expect(unfurls()).toEqual([]);

  online(true);
  expect(await screen.findByText("A post")).toBeDefined();
});
