import { fireEvent, screen, within } from "@testing-library/svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { viewport } from "$testing/dom";
import { client } from "$testing/pool";

import {
  BOARD,
  CREATE,
  RESEARCH,
  RESEARCHING,
  VAULT,
  aDestination,
  choose,
  describes,
  described,
  draw,
  onScreen,
  serving,
  settled,
  type Served,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

type Report = Awaited<ReturnType<typeof client.destinations.describe>>;
type Ask = {
  readonly id: string;
  readonly answer: (report: unknown) => void;
};

/** Every describe made, each held until the test answers it. */
let asks: Ask[] = [];

function held(served: Served = {}): void {
  serving(served);
  vi.spyOn(client.destinations, "describe").mockImplementation(
    (id) =>
      new Promise<Report>((resolve) =>
        asks.push({ id, answer: (report) => resolve(report as Report) }),
      ),
  );
}

const away = (detail: string) => ({ kind: "undescribable", detail });

const row = (name: string) => screen.getByRole("button", { name });
const again = (name: string) =>
  within(screen.getByRole("group", { name })).getByRole("button", {
    name: "Check again",
  });

async function asked(count: number): Promise<Ask> {
  await vi.waitFor(() => expect(asks).toHaveLength(count));
  return asks.at(-1)!;
}

/** Takes one and has its destination refuse. */
async function refused(name: string, why = "unmounted"): Promise<void> {
  const before = asks.length;
  await choose(name);
  (await asked(before + 1)).answer(away(why));
  await vi.waitFor(() => expect(row(name).title).toContain(why));
}

beforeEach(() => {
  asks = [];
});
afterEach(() => {
  vi.restoreAllMocks();
  viewport(1024);
});

for (const [at, wide] of [
  ["when wide", 1440],
  ["on a phone", 390],
] as const) {
  test(`${at} a refused destination is checked again, and picked once it answers`, async () => {
    viewport(wide);
    held();
    draw();
    await refused("Vault");

    await fireEvent.click(again("Vault"));
    const ask = await asked(2);
    expect(ask.id).toBe(VAULT);
    expect(settled().textContent).toContain("Vault");

    ask.answer(describes(CREATE));
    expect(await described()).toBeDefined();
    if (wide === 390) expect(onScreen()).toEqual(["place"]);

    await choose("change");
    expect(row("Vault")).toHaveProperty("disabled", false);
    expect(screen.queryByRole("button", { name: "Check again" })).toBeNull();
  });

  test(`${at} a template its destination refused is checked again, and applied`, async () => {
    viewport(wide);
    held(RESEARCHING);
    draw();
    await refused("research");

    await fireEvent.click(again("research"));
    (await asked(2)).answer(describes(CREATE));

    await screen.findByRole("button", { name: /for this route$/ });
    expect(settled().textContent).toContain("research");
  });
}

test("refused again, the row says the new reason and is offered again", async () => {
  held();
  draw();
  await refused("Vault");

  await fireEvent.click(again("Vault"));
  (await asked(2)).answer(away("still asleep"));

  await vi.waitFor(() =>
    expect(row("Vault").title).toBe("undescribable — still asleep"),
  );
  expect(again("Vault")).toBeDefined();
});

test.each([
  ["an answer", describes(CREATE)],
  ["a refusal", away("still asleep")],
])(
  "%s landing after something else was picked changes nothing about it",
  async (_, late) => {
    held({
      destinations: [
        aDestination(),
        aDestination({ id: BOARD, name: "Board" }),
      ],
    });
    draw();
    await refused("Vault");
    await fireEvent.click(again("Vault"));
    const first = await asked(2);
    await choose("change");
    await choose("Board");
    await asked(3);

    first.answer(late);
    await new Promise((resolve) => setTimeout(resolve));

    expect(settled().textContent).toContain("Board");
    expect(screen.queryByLabelText("directory")).toBeNull();
  },
);

test.each([
  ["a kind nothing here speaks", { kinds: ["webdav"] }, false],
  ["a kind that is spoken", { kinds: ["filesystem"] }, true],
])(
  "a refusal by %s offers Check again only where it can help",
  async (_, served, offered) => {
    held({ ...RESEARCHING, ...served });
    draw();
    await vi.waitFor(() => {
      let kinds: readonly unknown[] | undefined;
      client.destinations.allKinds
        .subscribe((now) => (kinds = now))
        .unsubscribe();
      expect(kinds).toHaveLength(1);
    });
    await refused("Vault");

    expect(
      screen.queryAllByRole("button", { name: "Check again" }),
    ).toHaveLength(offered ? 2 : 0);
  },
);

test("a template whose destination is disabled or gone offers none", async () => {
  held({
    destinations: [aDestination({ retired: true })],
    templates: [
      RESEARCH,
      { ...RESEARCH, id: "other", name: "other", destination: BOARD },
    ],
  });
  draw();

  await vi.waitFor(() =>
    expect(row("other").title).toBe("its destination was deleted"),
  );
  expect(row("research").title).toBe("its destination is disabled");
  expect(screen.queryByRole("button", { name: "Check again" })).toBeNull();
});
