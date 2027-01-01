import { fireEvent, screen, within } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { viewport } from "$testing/dom";
import { client } from "$testing/pool";
import { heading } from "$lib/frame/heading.svelte";
import {
  ENUM,
  capability,
  describes,
  CREATE_WITH_ENUM,
  serving,
  aCapture,
  draw,
  choose,
  RESEARCHING,
  PLACE_ASSETS,
  CREATE_SPLIT,
  aPaper,
  onScreen,
  CARRIER,
  LINE,
  RESEARCH,
  settled,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

/** The two layouts, by width: asserted as the classes that make them. */
test("stacks below the wide breakpoint and takes two columns from it", async () => {
  serving();

  const { container } = draw();
  const frame = container.firstElementChild as HTMLElement;

  expect(frame.className).toContain("flex-col");
  expect(frame.className).toContain(
    "wide:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
  );
  const item = screen.getByRole("region", { name: "item" });
  expect(item.className).toContain("border-r");
});

/** A capability whose arguments are only these, each a fixed set of values. */
function picking(properties: Record<string, Record<string, unknown>>) {
  return describes(capability("create", properties));
}

const COLUMN = {
  type: "string",
  enum: ["Inbox", "Later"],
  "x-notemap-path": true,
};

const next = () => screen.queryByRole("button", { name: "Next" });

/**
 * A phone's step that holds one choice moves on as it is picked, so its Next
 * waits for a value; one holding several, or a field typed into, keeps Next.
 */
type Stepping = {
  readonly step: "how" | "place";
  readonly serve: () => unknown;
  readonly item?: () => ReturnType<typeof aCapture>;
  /** Waited for, or checked, before Next is. */
  readonly ready?: () => unknown;
  /** Whether Next is drawn before anything is picked. */
  readonly next: boolean;
  readonly pick?: () => Promise<unknown>;
  /** The step on screen once picked. */
  readonly then?: "how" | "place" | "check";
  readonly holds?: () => void;
};

const STEPPING: readonly (readonly [string, Stepping])[] = [
  [
    "a how step holding one choice draws no Next until it holds a value, and moves on as it is picked",
    {
      step: "how",
      serve: () => serving({ description: describes(CREATE_WITH_ENUM) }),
      next: false,
      pick: () => choose("none"),
      then: "place",
      holds: () => expect(next()).not.toBeNull(),
    },
  ],
  [
    "a how step whose one choice has a default draws Next",
    {
      step: "how",
      serve: () =>
        serving({
          description: picking({ frontmatter: { ...ENUM, default: "full" } }),
        }),
      next: true,
      pick: () => fireEvent.click(next()!),
      then: "place",
    },
  ],
  [
    "the arrows change a one-choice how step's pick without moving on",
    {
      step: "how",
      serve: () => serving({ description: describes(CREATE_WITH_ENUM) }),
      next: false,
      pick: () =>
        fireEvent.keyDown(
          screen.getByRole("radiogroup", { name: "frontmatter" }),
          { key: "ArrowRight" },
        ),
      then: "how",
      holds: () =>
        expect(
          screen
            .getByRole("radio", { name: "none" })
            .getAttribute("aria-checked"),
        ).toBe("true"),
    },
  ],
  [
    "a pick that leaves a how step one choice does not move on",
    {
      step: "how",
      serve: () =>
        serving({
          ...CARRIER,
          description: describes(
            capability("create-or-append", {
              ...LINE,
              frontmatter: ENUM,
              shape: ENUM,
            }),
            CREATE_SPLIT,
            PLACE_ASSETS,
          ),
        }),
      item: aPaper,
      ready: () => expect(screen.getAllByRole("radiogroup")).toHaveLength(3),
      next: true,
      pick: () => choose("Attachments only"),
      then: "how",
    },
  ],
  [
    "a single browsed place field keeps Next, though it holds a fixed set",
    {
      step: "place",
      serve: () =>
        serving({
          description: picking({
            column: { ...COLUMN, "x-notemap-candidates": true },
          }),
        }),
      ready: () => screen.findByRole("combobox", { name: "column" }),
      next: true,
    },
  ],
  [
    "a how step holding more than one choice draws Next, and stays as one is picked",
    {
      step: "how",
      serve: () =>
        serving({ description: picking({ frontmatter: ENUM, shape: ENUM }) }),
      next: true,
      pick: () =>
        fireEvent.click(
          within(screen.getByRole("radiogroup", { name: "shape" })).getByRole(
            "radio",
            { name: "none" },
          ),
        ),
      then: "how",
    },
  ],
  [
    "a place step holding one pick draws no Next until it holds a value, and moves on as it is picked",
    {
      step: "place",
      serve: () => serving({ description: picking({ column: COLUMN }) }),
      ready: () => screen.findByRole("radio", { name: "Later" }),
      next: false,
      pick: () => choose("Later"),
      then: "check",
    },
  ],
  [
    "a place step holding more than one pick draws Next",
    {
      step: "place",
      serve: () =>
        serving({
          description: picking({
            column: COLUMN,
            lane: { ...COLUMN, enum: ["Top", "Bottom"] },
          }),
        }),
      next: true,
      pick: () => choose("Later"),
      then: "place",
    },
  ],
];

for (const [
  name,
  { step, serve, item, ready, next: drawn, pick, then, holds },
] of STEPPING) {
  test(`on a phone ${name}`, async () => {
    viewport(390);
    try {
      serve();
      draw(item?.());
      await choose(/Vault/);
      await vi.waitFor(() => expect(onScreen()).toEqual([step]));
      await ready?.();
      expect(next() !== null).toBe(drawn);
      if (pick === undefined) return;

      await pick();
      expect(onScreen()).toEqual([then]);
      holds?.();
      if (then === step) {
        expect(next()).not.toBeNull();
        return;
      }

      await fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(onScreen()).toEqual([step]);
      await fireEvent.click(next()!);
      expect(onScreen()).toEqual([then]);
    } finally {
      viewport(1024);
    }
  });
}

test("on a phone the steps come one at a time: where, then the place, then the check", async () => {
  viewport(390);
  serving();
  draw();

  await screen.findByRole("button", { name: "Vault" });
  expect(onScreen()).toEqual(["where"]);
  expect(screen.getByRole("button", { name: "Back" })).toHaveProperty(
    "disabled",
    true,
  );

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));

  await fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onScreen()).toEqual(["check"]);
  expect(screen.getByRole("button", { name: "Route" })).toBeDefined();

  await fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(onScreen()).toEqual(["place"]);
});

test("on a phone back takes a step back before it leaves the route", async () => {
  const watching: { onclose: (() => void) | null; destroyed: boolean }[] = [];
  vi.stubGlobal(
    "CloseWatcher",
    class {
      onclose: (() => void) | null = null;
      destroyed = false;
      constructor() {
        watching.push(this);
      }
      destroy() {
        this.destroyed = true;
      }
    },
  );
  const open = () => watching.filter((one) => !one.destroyed);
  viewport(390);
  serving();
  draw();

  await screen.findByRole("button", { name: "Vault" });
  expect(open()).toHaveLength(0);

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  await fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onScreen()).toEqual(["check"]);
  expect(open()).toHaveLength(1);

  open()[0]?.onclose?.();
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  open()[0]?.onclose?.();
  await vi.waitFor(() => expect(onScreen()).toEqual(["where"]));
  expect(open()).toHaveLength(0);
  vi.unstubAllGlobals();
});

test("on a phone a template that fixes its place goes from where to the check", async () => {
  viewport(390);
  serving(RESEARCHING);
  draw();

  await choose("research");
  await vi.waitFor(() => expect(onScreen()).toEqual(["check"]));
});

const UNUSABLE = {
  kind: "unusable",
  detail: "nothing here speaks the kanban kind",
};

test.each([
  ["destination", "Vault", {}],
  ["template's destination", "research", RESEARCHING],
])(
  "on a phone a %s refusing to describe itself goes back to where, which says why",
  async (_, name, served) => {
    viewport(390);
    try {
      serving({ ...served, description: UNUSABLE });
      draw();
      await choose(name);

      await vi.waitFor(() =>
        expect(screen.getByRole("button", { name }).title).toBe(
          "unusable — nothing here speaks the kanban kind",
        ),
      );
      expect(onScreen()).toEqual(["where"]);
      expect(screen.getByRole("button", { name: "Manual" })).toHaveProperty(
        "disabled",
        false,
      );
    } finally {
      viewport(1024);
    }
  },
);

test("on a phone a template the pool will not resolve is refused in where", async () => {
  viewport(390);
  try {
    serving({ templates: [RESEARCH] });
    draw();
    await choose("research");

    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "research" }).title).toBe(
        "refused: unknown-route",
      ),
    );
    expect(onScreen()).toEqual(["where"]);
  } finally {
    viewport(1024);
  }
});

test("on a phone a template still resolving stays at where, drawn as picked", async () => {
  viewport(390);
  serving(RESEARCHING);
  const resolving = vi
    .spyOn(client.templates, "resolve")
    .mockReturnValue(new Promise(() => undefined));
  try {
    draw();
    await choose("research");

    await vi.waitFor(() => expect(resolving).toHaveBeenCalled());
    expect(onScreen()).toEqual(["where"]);
    expect(settled().textContent).toContain("research");
  } finally {
    resolving.mockRestore();
    viewport(1024);
  }
});

test("when wide every step is on the one surface", async () => {
  viewport(1440);
  serving();
  draw();

  await screen.findByRole("button", { name: "Vault" });
  expect(onScreen()).toEqual(["where", "how", "place", "check"]);
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
});

test("on a phone the header says which step of how many, and a fact on the check opens its step", async () => {
  viewport(390);
  serving();
  draw();

  await screen.findByRole("button", { name: "Vault" });
  expect(heading.current?.aside).toBe("where  1 of 4");
  expect(heading.current?.title).toBe("route");

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  expect(heading.current?.aside).toBe("place  2 of 3");

  await fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onScreen()).toEqual(["check"]);

  await fireEvent.click(
    await screen.findByRole("button", { name: "Change destination" }),
  );
  await vi.waitFor(() => expect(onScreen()).toEqual(["where"]));
});
