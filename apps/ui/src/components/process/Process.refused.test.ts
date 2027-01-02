/** A template or a destination that was refused, in the form of a wide window. */
import { fireEvent, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import { asked } from "$testing/pool";

import { sent, toThe, vault } from "./form/vault.fixture";
import {
  asks,
  locked,
  marked,
  marks,
  opened,
  press,
  rows,
  stands,
  type,
} from "./form/form.fixture";
import {
  aDestination,
  BOARD,
  CREATE,
  describes,
  draw,
  RESEARCH,
  RESOLVED,
  routed,
  serving,
  type Served,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

const AWAY = { kind: "unavailable", detail: "the drive is not mounted" };

const option = (name: string): HTMLElement => {
  const found = screen
    .getAllByRole("option")
    .find((one) => one.textContent.trim().startsWith(name));
  if (found === undefined) throw new Error(`${name} is not offered`);
  return found;
};

/** A destination that is away, taken and refused, and what it describes from then on. */
async function refused(name: string, served: Served = {}) {
  const description: Record<string, unknown> = { ...AWAY };
  const transport = vault({ ...served, description });
  draw();
  await toThe(name);
  await screen.findAllByText(/the drive is not mounted/);
  await asks("where");
  return {
    transport,
    back(): void {
      for (const key of Object.keys(description)) delete description[key];
      Object.assign(description, describes(CREATE));
    },
  };
}

const TWO = {
  destinations: [aDestination({ id: BOARD, name: "Board" }), aDestination()],
};

test.each([
  ["⏎ on it", () => press("Enter")],
  ["⌘/ctrl+⏎", () => press("Enter", { mod: true })],
  ["a press", () => fireEvent.click(option("Vault"))],
])(
  "a destination that refused says why and is asked again by %s",
  async (_, again) => {
    const { back } = await refused("Vault");
    expect(opened()).toBe("where");
    expect(option("Vault").textContent).toContain("Check again");
    expect(option("Vault").ariaDisabled).toBeNull();

    back();
    await type("Vau");
    await marks("Vault");
    await again();
    await asks("directory");
    expect(locked()).toContain("where: Vault");
    expect(sent()).toHaveLength(0);

    await press("Escape");
    await press("k");
    await press("Enter");
    await asks("where");
    expect(option("Vault").textContent).not.toContain("Check again");
  },
);

test("refused again, it is offered again with what it said", async () => {
  await refused("Vault");
  await type("Vau");
  await marks("Vault");
  await press("Enter");
  await vi.waitFor(() =>
    expect(asked().filter((one) => one.endsWith("/description"))).toHaveLength(
      2,
    ),
  );
  await asks("where");
  expect(option("Vault").textContent).toContain("the drive is not mounted");
  expect(option("Vault").textContent).toContain("Check again");
});

test("the one that refused is stood on, and ⏎ asks it again at once", async () => {
  const { back } = await refused("Vault", TWO);
  expect(rows()).toEqual(["Board", "Vault"]);
  await marks("Vault");
  // The reason is its own, and Board was never asked.
  expect(option("Board").textContent).not.toContain("Check again");
  back();
  await press("Enter");
  await asks("directory");
  expect(locked()).toContain("where: Vault");
});

test("once something is typed, one that was not refused is marked first", async () => {
  await refused("Board", TWO);
  await marks("Board");
  await type("a");
  expect(rows()).toEqual(["Board", "Vault"]);
  expect(marked()).toBe("Vault");
});

test("a template its destination refused is asked again, and goes as the template", async () => {
  const { transport, back } = await refused("research", {
    templates: [RESEARCH],
    resolved: RESOLVED,
  });
  expect(option("research").textContent).toContain("Check again");
  back();
  await type("rese");
  await marks("research");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toEqual({ template: RESEARCH.id });
});

test("one asking cannot help is passed over, and a press does nothing to it", async () => {
  serving({
    destinations: [aDestination({ retired: true })],
    templates: [RESEARCH],
  });
  draw();
  await screen.findByText("its destination is disabled");
  expect(option("research").textContent).not.toContain("Check again");
  expect(option("research").ariaDisabled).toBe("true");
  expect(marked()).toBeUndefined();
  await fireEvent.click(option("research"));
  await press("Enter");
  expect(opened()).toBe("where");
  expect(screen.getByText("its destination is disabled")).toBeDefined();
});
