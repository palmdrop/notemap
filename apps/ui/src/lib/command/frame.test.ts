import { expect, test } from "vitest";

import { SURFACES } from "$components/frame/surfaces";
import { SECTIONS, settingsHref } from "$components/settings/href";
import { theme } from "$lib/frame/theme.svelte";

import { CATALOGUE } from "./catalogue";
import { labelOf } from "./command";
import { frameCommands } from "./frame";

const places = () =>
  frameCommands().flatMap((command) =>
    "href" in command ? [{ to: command.href, said: labelOf(command) }] : [],
  );

test("goes to each surface, the capture page and each section of settings, by its own name", () => {
  const surfaces = SURFACES.filter((one) => one.label !== "settings");

  expect(places().map(({ to }) => to)).toEqual([
    ...surfaces.map((one) => one.href),
    "/capture",
    ...SECTIONS.map((one) => settingsHref(one.slug)),
  ]);
  expect(
    places()
      .slice(-SECTIONS.length)
      .map(({ said }) => said),
  ).toEqual(SECTIONS.map((one) => `Settings → ${one.label}`));
  for (const command of frameCommands()) {
    if ("href" in command) expect(CATALOGUE[command.id].group).toBe("Go to");
  }
});

test("the theme is one of three, the one worn marked", () => {
  const offered = () => {
    const found = frameCommands().find((command) => command.id === "theme");
    if (found === undefined || !("choices" in found)) throw new Error("none");
    return found.choices;
  };
  expect(offered().filter((one) => one.on)).toMatchObject([{ key: "auto" }]);

  void offered()
    .find((one) => one.key === "dark")
    ?.run();
  expect(theme.choice).toBe("dark");
  expect(offered().filter((one) => one.on)).toMatchObject([{ key: "dark" }]);
  theme.choose("auto");
});
