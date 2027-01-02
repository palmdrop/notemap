import { fireEvent, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { asked as sentTo, json, routeOf } from "@notemap/client/testing";
import { asked, pool } from "$testing/pool";
import { NO_PREVIEW_OFFERED } from "$lib/status/said";
import {
  TEXT,
  capability,
  describes,
  CREATE,
  APPEND,
  aDestination,
  serving,
  servingVault,
  draw,
  choose,
  described,
  stayed,
  held,
  commit,
  drawAbout,
  holding,
  section,
  onPhone,
  toCheck,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

onPhone();

test("asks for the preview once the place is settled, and not before", async () => {
  serving();

  draw();
  await choose(/Vault/);
  const directory = await screen.findByLabelText("directory");

  // A required argument is still empty: there is nothing to preview yet.
  await new Promise((done) => setTimeout(done, 500));
  expect(asked()).not.toContain("POST /v1/items/one/route/preview");

  await fireEvent.input(directory, { target: { value: "inbox" } });

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(asked()).toContain("POST /v1/items/one/route/preview");
  // The label is `preview`, and nothing says who writes.
  expect(screen.queryByText(/would write/)).toBeNull();
});

test("asks again when the decision under it changes, keeping the last answer meanwhile", async () => {
  let answered = 0;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE));
    }
    if (route === "POST /v1/items/one/route/preview") {
      answered += 1;
      return json(200, {
        kind: "previewed",
        content: {
          mediaType: "text/markdown",
          text: `# for ${answered === 1 ? "inbox" : "drafts"}\n`,
          truncated: false,
        },
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);
  const directory = await screen.findByLabelText("directory");
  await fireEvent.input(directory, { target: { value: "inbox" } });
  await screen.findByText(/# for inbox/);

  await fireEvent.input(directory, { target: { value: "drafts" } });
  // Still up while the next one is on its way.
  expect(screen.getByText(/# for inbox/)).toBeDefined();

  expect(await screen.findByText(/# for drafts/)).toBeDefined();
  expect(answered).toBe(2);
});

test("drops a preview that resolves after the decision moved on", async () => {
  const releases: ((value: Response) => void)[] = [];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE));
    }
    if (route === "POST /v1/items/one/route/preview") {
      return new Promise<Response>((resolve) => releases.push(resolve));
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);
  const directory = await screen.findByLabelText("directory");
  await fireEvent.input(directory, { target: { value: "inbox" } });
  await vi.waitFor(() => {
    expect(releases).toHaveLength(1);
  });

  // The person types on while the request is out.
  await fireEvent.input(directory, { target: { value: "drafts" } });
  releases[0]?.(
    json(200, {
      kind: "previewed",
      content: {
        mediaType: "text/markdown",
        text: "# for inbox\n",
        truncated: false,
      },
    }),
  );

  await vi.waitFor(() => {
    expect(releases).toHaveLength(2);
  });
  expect(screen.queryByText(/# for inbox/)).toBeNull();
});

test("says what a preview would write that it cannot show", async () => {
  serving({
    preview: {
      kind: "previewed",
      content: { mediaType: "application/pdf", truncated: false },
    },
  });

  draw();
  await choose(/Vault/);
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  expect(await screen.findByText(/application\/pdf/)).toBeDefined();
});

test("clears a failed preview's message when the next one succeeds", async () => {
  let fail = true;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE));
    }
    if (route === "POST /v1/items/one/route/preview") {
      if (fail) {
        fail = false;
        return json(422, {
          error: { code: "arguments-invalid", facts: {} },
        });
      }
      return json(200, {
        kind: "previewed",
        content: {
          mediaType: "text/markdown",
          text: "# a thought\n",
          truncated: false,
        },
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);
  const directory = await screen.findByLabelText("directory");
  await fireEvent.input(directory, { target: { value: "inbox" } });
  expect(
    await screen.findByText(/that destination needs different arguments/),
  ).toBeDefined();

  await fireEvent.input(directory, { target: { value: "drafts" } });

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(
    screen.queryByText(/that destination needs different arguments/),
  ).toBeNull();
});

test("draws a kind that offers no preview as such, and still routes", async () => {
  serving({ preview: { kind: "not-offered" } });

  draw();
  await choose(/Vault/);
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  expect(await screen.findByText(NO_PREVIEW_OFFERED)).toBeDefined();

  await commit();
  await stayed();
});

test("says a destination that could not be reached, and routing is still available", async () => {
  serving({
    preview: {
      kind: "unreachable",
      detail: "the vault is asleep",
    },
  });

  draw();
  await choose(/Vault/);
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  // In plain ink: the destination being asleep is ordinary, not a failure.
  const said = await screen.findByText("out of reach");
  expect(said.className).not.toContain("text-danger");
  await toCheck();
  expect(held(screen.getByRole("button", { name: "Route" }))).toBe(false);
});

/** The head line the schema-driven form's arguments name, above the preview. */
test("the preview's head says the destination and the full place it names", async () => {
  serving();

  draw();
  await choose(/Vault/);
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(screen.getByText("Vault / inbox")).toBeDefined();
});

test("a preview whose arguments name no place heads nothing, rather than an undefined one", async () => {
  serving({
    description: describes(capability("create", { title: TEXT })),
  });

  draw();
  await choose(/Vault/);

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(screen.queryByText(/Vault \//)).toBeNull();
  expect(screen.queryByText(/undefined/)).toBeNull();
});

/** The name a blank leaf would get is the same code the line forecasts with. */
test("the preview's head says the full path the typed line names", async () => {
  servingVault([]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "research/" } });

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(screen.getByText("Vault / research/a-thought.md")).toBeDefined();
});

test("a preview being asked for stands in the block it will fill", async () => {
  holding("POST /v1/items/one/route/preview");
  draw();
  await choose(/Vault/);
  await fireEvent.input(await described(), { target: { value: "inbox" } });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route/preview");
  });
  expect(section("check").querySelector("[data-asking]")).not.toBeNull();
  expect(screen.queryByText(/# a thought/)).toBeNull();
});

/** The settling wait is a wait on the preview too: what is up answers a decision that no longer stands. */
test("the asking mark stands from the keystroke, before the next preview is asked", async () => {
  const transport = serving({ description: describes(APPEND) });

  draw();
  await choose("Vault");
  await screen.findByText(/# a thought/);
  const previews = () =>
    sentTo(transport).filter(
      (request) => routeOf(request) === "POST /v1/items/one/route/preview",
    );
  expect(section("check").querySelector("[data-asking]")).toBeNull();

  await choose("Edit");
  await fireEvent.input(await screen.findByLabelText("words"), {
    target: { value: "a note, tidied" },
  });

  expect(previews()).toHaveLength(1);
  expect(section("check").querySelector("[data-asking]")).not.toBeNull();
  expect(screen.getByText(/# a thought/)).toBeDefined();

  await vi.waitFor(() => {
    expect(previews()).toHaveLength(2);
  });
  await vi.waitFor(() => {
    expect(section("check").querySelector("[data-asking]")).toBeNull();
  });
});
