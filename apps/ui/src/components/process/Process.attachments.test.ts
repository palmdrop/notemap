import { fireEvent, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { asked, sent } from "$testing/pool";
import {
  VAULT,
  BOARD,
  capability,
  describes,
  aDestination,
  serving,
  draw,
  choose,
  commit,
  aPaper,
  CARRIER,
  onPhone,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

onPhone();

test("offers attachments only where the item has attachments and the destination a carrier", async () => {
  serving(CARRIER);

  draw(aPaper());
  await choose(/Vault/);

  expect(
    await screen.findByRole("radio", { name: /Attachments only/ }),
  ).toBeDefined();
  const everything = screen.getByRole("radio", { name: "Everything" });
  expect(everything.getAttribute("aria-checked")).toBe("true");
});

test("does not offer attachments only for a capture with none", async () => {
  serving(CARRIER);

  draw();
  await choose(/Vault/);
  await screen.findByRole("combobox", { name: "place" });

  expect(screen.queryByRole("radio", { name: /Attachments only/ })).toBeNull();
});

test("attachments only routes the carrier to the folder the line had typed", async () => {
  serving(CARRIER);

  draw(aPaper());
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "library/paper-notes.md" } });
  await choose(/Attachments only/);

  const folder = (await screen.findByRole("combobox", {
    name: "folder",
  })) as HTMLInputElement;
  expect(folder.value).toBe("library");
  expect(screen.queryByRole("combobox", { name: "place" })).toBeNull();

  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({
    destination: VAULT,
    capability: "place-assets",
    arguments: { directory: "library" },
  });
});

test("taking everything gives the line back as it was, in the folder as it stands", async () => {
  serving(CARRIER);

  draw(aPaper());
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "library/a.md" } });
  await choose(/Attachments only/);
  await screen.findByRole("combobox", { name: "folder" });
  await choose("Everything");

  const back = (await screen.findByRole("combobox", {
    name: "place",
  })) as HTMLInputElement;
  expect(back.value).toBe("library/a.md");
});

test("draws no edit while only the attachments go, and lets a rewrite go", async () => {
  serving(CARRIER);

  draw(aPaper());
  await choose(/Vault/);
  await screen.findByRole("combobox", { name: "place" });

  await fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  await fireEvent.input(screen.getByLabelText("words"), {
    target: { value: "rewritten" },
  });
  await choose(/Attachments only/);

  expect(screen.queryByLabelText("words")).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();

  await commit();
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  const body = (await sent()).find(
    (each) =>
      (each as Record<string, unknown>)["capability"] === "place-assets",
  ) as Record<string, unknown>;
  expect(body).not.toHaveProperty("content");
});

const LIBRARY = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a81",
  name: "library",
  destination: VAULT,
  capability: "place-assets",
  arguments: { directory: "library" },
  folder: "create",
};

const FILED = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a82",
  name: "filed",
  destination: VAULT,
  capability: "create",
  arguments: { directory: "research", filename: "a.md" },
  folder: "require",
};

/** A fact a taken template fixed, as the check draws it folded. */
const foldedFact = async (label: string) => {
  const fact = await screen.findByRole("button", {
    name: `Change ${label} for this route`,
  });
  const line = fact.querySelector("small")?.textContent?.trim();
  const said = fact.querySelector("dd")?.textContent ?? "";
  return { value: said.replace(line ?? "", "").trim(), line };
};

const routeSent = async () => {
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  return sent();
};

test("a template placing the attachments alone draws attachments only taken, and commits as itself", async () => {
  serving({
    ...CARRIER,
    templates: [LIBRARY],
    resolved: {
      destination: VAULT,
      capability: "place-assets",
      arguments: { directory: "library" },
    },
  });

  draw(aPaper());
  await choose("library");

  const action = await screen.findByText("attachments only");
  expect(action.closest("[data-fact]")?.getAttribute("data-fact")).toBe(
    "action",
  );
  expect(await foldedFact("folder")).toEqual({
    value: "library",
    line: "set by library; change it for this route",
  });

  await commit();
  expect(await routeSent()).toContainEqual({ template: LIBRARY.id });
});

/** Only the toggle used to let a rewrite go, so a template reached after one sent it. */
test("a rewrite made before taking an attachments-only template is neither drawn nor sent", async () => {
  serving({
    ...CARRIER,
    templates: [LIBRARY],
    resolved: {
      destination: VAULT,
      capability: "place-assets",
      arguments: { directory: "library" },
    },
  });

  draw(aPaper());
  await fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  await fireEvent.input(screen.getByLabelText("words"), {
    target: { value: "rewritten" },
  });
  await choose("library");
  await screen.findByText("attachments only");

  expect(screen.queryByLabelText("words")).toBeNull();
  expect(screen.queryByText("rewritten")).toBeNull();

  await commit();
  const bodies = (await routeSent()) as Record<string, unknown>[];
  expect(bodies.every((body) => !("content" in body))).toBe(true);
});

test("attachments only keeps a create template's folder and its folder mode", async () => {
  serving({
    ...CARRIER,
    templates: [FILED],
    resolved: {
      destination: VAULT,
      capability: "create",
      arguments: { directory: "research", filename: "a.md", folder: "require" },
    },
  });

  draw(aPaper());
  await choose("filed");
  await fireEvent.click(
    await screen.findByRole("button", {
      name: "Change directory for this route",
    }),
  );
  await choose("Attachments only");

  const folder = (await screen.findByRole("combobox", {
    name: "folder",
  })) as HTMLInputElement;
  expect(folder.value).toBe("research");

  await commit();
  expect(await routeSent()).toContainEqual({
    destination: VAULT,
    capability: "place-assets",
    arguments: { directory: "research", folder: "require" },
  });
});

/** Back as it was, so nothing was corrected and it commits as the template. */
test("everything gives a create template back as itself", async () => {
  serving({
    ...CARRIER,
    templates: [FILED],
    resolved: {
      destination: VAULT,
      capability: "create",
      arguments: { directory: "research", filename: "a.md", folder: "require" },
    },
  });

  draw(aPaper());
  await choose("filed");
  await fireEvent.click(
    await screen.findByRole("button", {
      name: "Change directory for this route",
    }),
  );
  await choose("Attachments only");
  await screen.findByRole("combobox", { name: "folder" });
  await choose("Everything");

  await commit();
  expect(await routeSent()).toContainEqual({ template: FILED.id });
});

/** A board's two: both take the channel, and neither is a path, so the surface settles nothing. */
const CHANNEL = { channel: { type: "string", title: "channel" } };
const BOARD_CREATE = capability("create", CHANNEL, { required: ["channel"] });
const BOARD_PLACE_ASSETS = capability("place-assets", CHANNEL, {
  required: ["channel"],
  "x-notemap-carries": "assets",
});

const BOARDED = {
  destinations: [aDestination({ id: BOARD, name: "Board", kind: "arena" })],
  description: describes(BOARD_CREATE, BOARD_PLACE_ASSETS),
};

/** A kind that settles nothing offers the carrier under `do` rather than as a switch. */
test("a kind that settles nothing offers both capabilities for a capture with attachments", async () => {
  serving(BOARDED);

  draw(aPaper());
  await choose(/Board/);

  expect(await screen.findByRole("radio", { name: "new note" })).toBeDefined();
  expect(screen.getByRole("radio", { name: "attachments only" })).toBeDefined();
  // The switch belongs to a kind that settles one; this one asks instead.
  expect(screen.queryByRole("radio", { name: /Attachments only/ })).toBeNull();
});

/**
 * Nothing for it to carry, so it is not a choice: with the other capability
 * alone the kind settles that one, and the place is asked at once.
 */
test("a capability carrying the attachments alone is not offered for a capture with none", async () => {
  serving(BOARDED);

  draw();
  await choose(/Board/);

  expect(await screen.findByLabelText("channel")).toBeDefined();
  expect(screen.queryByRole("radio", { name: "attachments only" })).toBeNull();
  expect(screen.queryByRole("radio", { name: "new note" })).toBeNull();
});

/**
 * The one thing keeping the carrier in the list for an item with no
 * attachment: a template took it, so the form has fields to draw and the
 * decision commits as the template rather than as nothing.
 */
test("a template that placed the attachments alone still draws for a capture with none", async () => {
  serving({
    ...CARRIER,
    templates: [LIBRARY],
    resolved: {
      destination: VAULT,
      capability: "place-assets",
      arguments: { directory: "library" },
    },
  });

  draw();
  await choose("library");

  const action = await screen.findByText("attachments only");
  expect(action.closest("[data-fact]")?.getAttribute("data-fact")).toBe(
    "action",
  );
  expect(await foldedFact("folder")).toEqual({
    value: "library",
    line: "set by library; change it for this route",
  });

  await commit();
  expect(await routeSent()).toContainEqual({ template: LIBRARY.id });
});
