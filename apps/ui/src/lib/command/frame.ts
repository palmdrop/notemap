import { resolve } from "$app/paths";

import { settingsHref } from "$components/settings/href";

import { newCapture } from "../capture/new-capture.svelte";
import { width } from "../frame/breakpoint";
import { theme, THEMES } from "../frame/theme.svelte";

import type { Command } from "./command";
import { commandPalette } from "./command-palette.svelte";

const capital = (word: string): string =>
  word.charAt(0).toUpperCase() + word.slice(1);

/** What the frame round every page offers, whichever page it is. */
export function frameCommands(): readonly Command[] {
  return [
    {
      id: "command-palette",
      whileWriting: true,
      run: () => commandPalette.open(),
    },
    width.wide
      ? { id: "new-capture", run: () => newCapture.ask() }
      : { id: "new-capture", href: resolve("/capture") },
    {
      id: "theme",
      choices: THEMES.map((one) => ({
        key: one,
        label: capital(one),
        on: theme.choice === one,
        run: () => theme.choose(one),
      })),
    },
    { id: "go-queue", href: resolve("/") },
    { id: "go-feed", href: resolve("/feed") },
    { id: "go-log", href: resolve("/log") },
    { id: "go-settings", href: resolve("/settings") },
    { id: "go-destinations", href: settingsHref("destinations") },
    { id: "go-templates", href: settingsHref("templates") },
    { id: "go-accounts", href: settingsHref("accounts") },
    { id: "go-pool", href: settingsHref("pool") },
    { id: "go-keys", href: settingsHref("keys") },
    { id: "go-access", href: settingsHref("access") },
    { id: "go-server", href: settingsHref("server") },
    { id: "go-storage", href: settingsHref("storage") },
    { id: "go-appearance", href: settingsHref("appearance") },
  ];
}
