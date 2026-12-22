import { createRawSnippet } from "svelte";
import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import { json, routeOf } from "@notemap/client/testing";

import { asked, client, pool } from "$testing/pool";
import { viewport } from "$testing/dom";
import { COUNTED_AFTER } from "$lib/client/waited.svelte";
import Layout from "./+layout.svelte";

vi.mock("$app/paths", () => ({
  resolve: (path: string) => path,
}));

vi.mock("$app/state", () => ({
  page: { url: new URL("http://localhost/"), route: { id: "/" }, params: {} },
  updated: { current: false, check: () => Promise.resolve(false) },
  navigating: { to: null },
}));

const children = createRawSnippet(() => ({
  render: () => `<p>the surface</p>`,
}));

const shut = () =>
  json(200, { authenticated: false, requiresCredentials: true });

test("a shut door draws the login, and typing a password makes it signable", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/session" ? shut() : json(200, {}),
  );

  render(Layout, { children });

  const button = await screen.findByRole("button", { name: /sign in/i });
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(screen.queryByText("the surface")).toBeNull();

  await fireEvent.input(screen.getByLabelText("password", { exact: false }), {
    target: { value: "correct horse battery staple" },
  });

  expect(button.getAttribute("aria-disabled")).toBeNull();
});

test("signing in through the shell reaches the daemon and draws the surface", async () => {
  let signedIn = false;
  pool((request) => {
    const route = routeOf(request);
    if (route === "POST /v1/session") {
      signedIn = true;
      return json(200, {
        authenticated: true,
        requiresCredentials: true,
        identity: { kind: "session", id: "abc" },
      });
    }
    if (route === "GET /v1/session") {
      return signedIn
        ? json(200, {
            authenticated: true,
            requiresCredentials: true,
            identity: { kind: "session", id: "abc" },
          })
        : shut();
    }
    return json(200, { values: [] });
  });

  render(Layout, { children });

  await fireEvent.input(
    await screen.findByLabelText("password", { exact: false }),
    { target: { value: "correct horse battery staple" } },
  );
  await fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

  await waitFor(() => {
    expect(asked()).toContain("POST /v1/session");
  });
  expect(await screen.findByText("the surface")).toBeDefined();
});

const open = () =>
  json(200, {
    authenticated: true,
    requiresCredentials: true,
    identity: { kind: "session", id: "abc" },
  });

test("reads the pool settings on start, without anyone opening settings", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/session") return open();
    if (route === "GET /v1/settings") {
      return json(200, { values: [{ name: "unfurl", value: false }] });
    }
    return json(200, { values: [] });
  });

  render(Layout, { children });

  await waitFor(() => {
    expect(client.settings.held).toEqual([{ name: "unfurl", value: false }]);
  });
});

test("reads the pool settings again once the door opens", async () => {
  let signedIn = false;
  pool((request) => {
    const route = routeOf(request);
    if (route === "POST /v1/session") {
      signedIn = true;
      return open();
    }
    if (route === "GET /v1/session") return signedIn ? open() : shut();
    if (route === "GET /v1/settings") {
      return signedIn
        ? json(200, { values: [{ name: "unfurl", value: true }] })
        : json(401, { error: { code: "unauthenticated" } });
    }
    return json(200, { values: [] });
  });

  render(Layout, { children });

  await fireEvent.input(
    await screen.findByLabelText("password", { exact: false }),
    { target: { value: "correct horse battery staple" } },
  );
  await fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

  await waitFor(() => {
    expect(client.settings.held).toEqual([{ name: "unfurl", value: true }]);
  });
});

test("reads the tags in use again once the door opens", async () => {
  let signedIn = false;
  pool((request) => {
    const route = routeOf(request);
    if (route === "POST /v1/session") {
      signedIn = true;
      return open();
    }
    if (route === "GET /v1/session") return signedIn ? open() : shut();
    if (route === "GET /v1/tags") {
      return signedIn
        ? json(200, {
            values: [{ name: "quote", items: 2, unprocessed: 1 }],
          })
        : json(401, { error: { code: "unauthenticated" } });
    }
    return json(200, { values: [] });
  });

  render(Layout, { children });

  await fireEvent.input(
    await screen.findByLabelText("password", { exact: false }),
    { target: { value: "correct horse battery staple" } },
  );
  await fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

  let inUse: readonly { name: string }[] = [];
  client.tags.inUse.subscribe((now) => (inUse = now));
  await waitFor(() => {
    expect(inUse.map((use) => use.name)).toEqual(["quote"]);
  });
});

test("settings end where their rows do; a list keeps room under its last row", async () => {
  const { page } = await import("$app/state");
  const route = page.route as { id: string };
  pool(() => json(200, { values: [] }));

  const sheet = async () =>
    (await screen.findByText("the surface")).closest(".overflow-x-clip");

  const listed = render(Layout, { children });
  expect((await sheet())?.className).toContain("pb-24");
  listed.unmount();

  route.id = "/settings/[section]";
  try {
    render(Layout, { children });
    expect((await sheet())?.className).not.toContain("pb-24");
  } finally {
    route.id = "/";
  }
});

test("the menu counts work waiting to send only once it has waited, not as it drains", async () => {
  viewport(1300);
  vi.useFakeTimers();
  try {
    const transport = pool(() => json(200, { values: [] }));
    render(Layout, { children });
    await vi.advanceTimersByTimeAsync(0);
    expect(screen.getByText("the surface")).toBeDefined();

    transport.unreachable(true);
    await client.tag("one", "kind/quote");
    await vi.advanceTimersByTimeAsync(COUNTED_AFTER - 100);
    expect(screen.queryByText(/waiting to send/)).toBeNull();

    await vi.advanceTimersByTimeAsync(200);
    expect(screen.getByText("1 waiting to send")).toBeDefined();
  } finally {
    vi.useRealTimers();
    viewport(1024);
  }
});
