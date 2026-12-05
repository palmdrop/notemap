import { join } from "node:path";

import {
  askedFor,
  capturing,
  described,
  offered,
  type AskedField,
  type Attachable,
} from "@notemap/capture";
import type { Client, RoutingTemplate } from "@notemap/client";
import {
  createCliRenderer,
  InputRenderableEvents,
  type KeyEvent,
  type PasteEvent,
  type RenderContext,
} from "@opentui/core";

import { dialogFiles } from "#attach/dialog";
import { fuzzyFiles, hasTool } from "#attach/fuzzy";
import { managedFiles } from "#attach/manager";
import { pastedFiles } from "#attach/pasted";
import { CHANNEL } from "#commands/capture";
import type { Context } from "#commands/context";
import { refusedIn, refusedSaid } from "#commands/drain";
import { dataDirectory } from "#config/paths";
import { EXIT } from "#system/exit";
import { said } from "#system/io";

import {
  askedOffline,
  firstMissing,
  keyOf,
  suppliedFor,
  triggeredBy,
  valuesOf,
} from "./asking";
import { drafts } from "./draft";
import {
  ACCENT,
  fieldRow,
  LABEL,
  laidOut,
  named,
  type FieldRow,
} from "./layout";
import {
  actionOf,
  clamped,
  clearing,
  cycled,
  draftOf,
  fieldEntered,
  firstChoice,
  moved,
  removed,
  stepOf,
  stepped,
  stopAt,
  stopsOf,
  tagEntered,
  type Action,
  windowed,
  type Stop,
} from "./state";
import { suggested } from "./suggest";

const SIGNALS = ["SIGHUP", "SIGTERM", "SIGINT"] as const;
// Enough to step through every tag in use, a line's width at a time.
const OFFERED = 200;

/** The capture box: the words, the tags, what a trigger tag asks, and attachments. */
export async function box(context: Context): Promise<number> {
  const { place } = context;
  const shelf = drafts(join(dataDirectory(place), "draft"));
  const draft = shelf.read();

  const renderer = await createCliRenderer({
    exitOnCtrlC: false,
    exitSignals: [],
    useMouse: false,
    screenMode: "alternate-screen",
  });
  // OpenTUI's renderer is its own render context, but not to a compiler that
  // reads optional properties exactly.
  const ctx = renderer as unknown as RenderContext;

  let tags: string[] = [...draft.tags];
  let files: Attachable[] = [...draft.files];
  let offeredTags: readonly string[] = [];
  let templates: readonly RoutingTemplate[] = [];
  const asked = new Map<string, readonly AskedField[]>();
  const askedOfPool = new Set<string>();
  const given = new Map<string, string>();
  let fields: readonly AskedField[] = [];
  let focus = 0;
  let choice = -1;
  let offset = 0;
  let picked = 0;
  let busy = false;
  let settled = false;
  let armed = false;
  const askers = new Set<Client>();

  const laid = laidOut(ctx, draft.text);
  renderer.root.add(laid.root);
  const { note, chosenText, tagInput, tagHints, fieldRows, filesText, notice } =
    laid;
  const inputs = new Map<string, FieldRow>();

  const stops = (): readonly Stop[] =>
    stopsOf(fields.map(keyOf), files.length > 0);
  const current = (): Stop => stopAt(stops(), focus);
  const fieldAt = (key: string) => fields.find((one) => keyOf(one) === key);

  function say(line: string): void {
    notice.content = line;
  }

  const keep = () => {
    if (!settled) shelf.keep(draftOf(note.plainText, tags, files));
  };

  const offersOf = (
    values: readonly string[],
    typed: string,
    taken: readonly string[] = [],
  ) => suggested(values, typed, taken, OFFERED);

  function hintsFor(
    values: readonly string[],
    typed: string,
    taken: readonly string[] = [],
  ) {
    const offeredNow = offersOf(values, typed, taken);
    choice = clamped(choice, offeredNow.length);
    // The box's padding either side, and the label the offers line up under.
    const width = Math.max(renderer.width - 2 - LABEL, 10);
    const shown = windowed(offeredNow, choice, width, offset);
    offset = shown.start;
    return { offeredNow, line: shown.line };
  }

  function drawTags(): void {
    chosenText.content =
      tags.length === 0 ? "" : `${tags.map((tag) => `#${tag}`).join(" ")} `;
    tagHints.content =
      current().kind === "tags"
        ? " ".repeat(LABEL) + hintsFor(offeredTags, tagInput.value, tags).line
        : "";
  }

  function drawFiles(): void {
    if (files.length === 0) {
      filesText.content = "";
      return;
    }
    const onFiles = current().kind === "files";
    filesText.fg = onFiles ? ACCENT : "white";
    filesText.content =
      "files".padEnd(LABEL) +
      files
        .map((file, at) =>
          onFiles && at === picked ? `[${named(file)}]` : named(file),
        )
        .join("  ") +
      (onFiles ? "   ⌫ removes" : "");
  }

  function drawFields(): void {
    const at = current();
    for (const one of fields) {
      const key = keyOf(one);
      const held = inputs.get(key);
      if (held === undefined) continue;
      held.hints.content =
        at.kind === "field" && at.key === key
          ? " ".repeat(LABEL) + hintsFor(valuesOf(one), held.input.value).line
          : "";
    }
  }

  function draw(): void {
    drawTags();
    drawFields();
    drawFiles();
    renderer.requestRender();
  }

  /** Where the highlight starts in the tags or a field, from what is typed there. */
  function startChoice(): void {
    offset = 0;
    const at = current();
    if (at.kind === "tags") {
      const typed = tagInput.value;
      choice = firstChoice(offersOf(offeredTags, typed, tags), typed);
    } else if (at.kind === "field") {
      const field = fieldAt(at.key);
      const typed = inputs.get(at.key)?.input.value ?? "";
      if (field === undefined) return;
      choice = firstChoice(
        offersOf(valuesOf(field), typed),
        typed,
        field.default,
      );
    }
  }

  function focusStop(): void {
    const at = current();
    if (at.kind === "note") note.focus();
    else if (at.kind === "tags") tagInput.focus();
    else if (at.kind === "field") inputs.get(at.key)?.input.focus();
    else renderer.currentFocusedRenderable?.blur();
    startChoice();
    draw();
  }

  function move(by: number): void {
    focus = moved(focus, by, stops().length);
    focusStop();
  }

  function rebuildFields(): void {
    fields = tags.flatMap((tag) => {
      const template = triggeredBy(tag, templates);
      if (template === undefined) return [];
      return asked.get(tag) ?? askedOffline(tag, template);
    });
    const wanted = new Set(fields.map(keyOf));
    for (const [key, held] of inputs) {
      if (wanted.has(key)) continue;
      fieldRows.remove(held.row);
      fieldRows.remove(held.hints);
      held.row.destroyRecursively();
      held.hints.destroy();
      inputs.delete(key);
    }
    for (const one of fields) {
      const key = keyOf(one);
      if (inputs.has(key)) continue;
      const held = fieldRow(ctx, one, given.get(key) ?? "");
      held.input.on(InputRenderableEvents.INPUT, () => {
        given.set(key, held.input.value);
        startChoice();
        draw();
      });
      fieldRows.add(held.row);
      fieldRows.add(held.hints);
      inputs.set(key, held);
    }
    draw();
  }

  /** What a chosen trigger tag's destination holds, asked once, in the background. */
  function askPool(tag: string): void {
    const template = triggeredBy(tag, templates);
    if (template === undefined || askedOfPool.has(tag)) return;
    if (Object.keys(template.asked ?? {}).length === 0) return;
    askedOfPool.add(tag);
    void context
      .config()
      .then(async (config) => {
        if (config.url === undefined || settled) return;
        const client = context.ask(config);
        askers.add(client);
        try {
          asked.set(tag, await askedFor(client, tag, template));
          if (!settled) rebuildFields();
        } finally {
          askers.delete(client);
          await client.close();
        }
      })
      .catch(() => undefined);
  }

  function setTags(next: readonly string[]): void {
    tags = [...new Set(next)];
    for (const tag of tags) askPool(tag);
    rebuildFields();
    keep();
  }

  function addTag(tag: string): void {
    const clean = tag.trim();
    if (clean !== "") setTags([...tags, clean]);
    tagInput.value = "";
    startChoice();
    draw();
  }

  function attach(more: readonly Attachable[]): void {
    if (more.length === 0) return;
    files = [...files, ...more];
    say(`Attached ${more.map(named).join(", ")}`);
    keep();
    draw();
  }

  async function finish(line?: string): Promise<number> {
    settled = true;
    for (const signal of SIGNALS) process.off(signal, ended);
    // What the pool was being asked would hold the process, and its window, open.
    for (const client of askers) void client.close();
    renderer.destroy();
    await renderer.closed;
    if (line !== undefined) context.io.err(line);
    return EXIT.done;
  }

  let leave: (code: number) => void = () => undefined;
  const left = new Promise<number>((resolve) => (leave = resolve));

  // A closed terminal or a signal leaves the draft behind, as Escape does.
  const ended = () => {
    keep();
    void finish().then(leave);
  };
  for (const signal of SIGNALS) process.on(signal, ended);

  async function submit(): Promise<void> {
    const text = note.plainText;
    if (text.trim() === "" && files.length === 0) {
      say("Nothing to capture: give it words or a file.");
      return;
    }
    const missing = firstMissing(fields, given);
    if (missing !== undefined) {
      say(`${missing.tag} needs ${missing.label}`);
      focus = stops().findIndex(
        (one) => one.kind === "field" && one.key === keyOf(missing),
      );
      focusStop();
      return;
    }

    busy = true;
    say("Capturing…");
    const client = context.open({});
    try {
      const captured = await capturing(client, {
        channel: CHANNEL,
        text,
        files,
        tags,
        arguments: suppliedFor(fields, given),
      });
      if (captured.kind === "refused") {
        say(`Nothing was captured: ${said(captured.error)}`);
        return;
      }
      shelf.drop();
      settled = true;
    } finally {
      await client.close();
      busy = false;
    }
    leave(await finish(`Held — ${described(text, files)}`));
  }

  const ignored = () => undefined;

  /**
   * Runs a tool that takes the terminal while the box steps aside. The terminal
   * is no longer raw, so a Ctrl+C meant for the tool reaches the box too: it is
   * the tool's to answer, as a shell leaves it to what it runs.
   */
  async function aside<T>(tool: () => Promise<T>): Promise<T> {
    process.off("SIGINT", ended);
    process.on("SIGINT", ignored);
    await renderer.suspend();
    try {
      return await tool();
    } finally {
      await renderer.resume();
      process.off("SIGINT", ignored);
      if (!settled) process.on("SIGINT", ended);
    }
  }

  async function open(): Promise<void> {
    const picker = await context.picker();
    if (picker !== "dialog") {
      attach(await aside(() => managedFiles(picker, context.run)));
      return;
    }
    say("Choosing in the file dialog…");
    attach(await dialogFiles(place, context.run));
    if (notice.content.toString() === "Choosing in the file dialog…") say("");
  }

  /** Paths that name files and nothing else are attached; anything else is text. */
  function pastedIn(text: string): boolean {
    const pasted = pastedFiles(text, place.home);
    if (pasted === undefined) return false;
    attach(pasted);
    return true;
  }

  /** What the clipboard holds: its picture attached, or its words pasted where the focus is. */
  async function clipboard(): Promise<void> {
    const picture = await context.clipboard();
    if (picture !== undefined) {
      // Held as a file, so the draft keeps it; held in memory where it cannot be.
      attach([await shelf.hold(picture).catch(() => picture)]);
      return;
    }
    const text = await context.clipboardText();
    if (text === undefined || text === "") {
      say("The clipboard is empty.");
      return;
    }
    if (pastedIn(text)) return;
    const at = current();
    if (at.kind === "note") note.insertText(text);
    else if (at.kind === "tags") tagInput.insertText(text);
    else if (at.kind === "field") inputs.get(at.key)?.input.insertText(text);
    else say("Words are pasted into the note, the tags or a field.");
  }

  async function edit(): Promise<void> {
    const text = await aside(() => context.edit(note.plainText));
    if (text === undefined) {
      say("The editor exited with an error; the note is as it was.");
      return;
    }
    note.replaceText(text);
    note.gotoBufferEnd();
    focus = 0;
    focusStop();
  }

  async function pick(
    how: "find" | "open" | "clipboard" | "edit",
  ): Promise<void> {
    busy = true;
    try {
      if (how === "find") {
        attach(
          await aside(() =>
            fuzzyFiles(place, context.run, hasTool(context.run, "fd")),
          ),
        );
      } else if (how === "open") await open();
      else if (how === "clipboard") await clipboard();
      else await edit();
    } catch (error) {
      say(said(error));
    } finally {
      busy = false;
      draw();
    }
  }

  function onTags(key: KeyEvent): boolean {
    const typed = tagInput.value;
    const { offeredNow } = hintsFor(offeredTags, typed, tags);
    const step = stepOf(key);
    if (step !== undefined) {
      choice = cycled(choice, offeredNow.length, step);
      draw();
      return true;
    }
    if (key.name === "return") {
      const entered = tagEntered(typed, offeredTags, offeredNow, choice);
      if (entered.kind === "next") move(1);
      else addTag(entered.tag);
      return true;
    }
    if (key.sequence === ",") {
      addTag(typed);
      return true;
    }
    if (key.name === "backspace" && typed === "" && tags.length > 0) {
      setTags(tags.slice(0, -1));
      return true;
    }
    return false;
  }

  function onField(key: KeyEvent, at: string): boolean {
    const field = fieldAt(at);
    const held = inputs.get(at);
    if (field === undefined || held === undefined) return false;
    const { offeredNow } = hintsFor(valuesOf(field), held.input.value);
    const step = stepOf(key);
    if (step !== undefined) {
      choice = cycled(choice, offeredNow.length, step);
      draw();
      return true;
    }
    if (key.name === "return") {
      const chosen = fieldEntered(
        held.input.value,
        valuesOf(field),
        offeredNow,
        choice,
      );
      if (chosen !== undefined) {
        held.input.value = chosen;
        given.set(at, chosen);
      }
      move(1);
      return true;
    }
    return false;
  }

  function onFiles(key: KeyEvent): boolean {
    if (key.name === "left" || key.name === "up")
      picked = stepped(picked, -1, files.length);
    else if (key.name === "right" || key.name === "down") {
      picked = stepped(picked, 1, files.length);
    } else if (key.name === "backspace" || key.name === "delete") {
      const left = removed(files, picked);
      files = [...left.files];
      picked = left.picked;
      if (files.length === 0) move(-1);
      keep();
    } else return false;
    draw();
    return true;
  }

  function clear(): void {
    note.setText("");
    tagInput.value = "";
    files = [];
    given.clear();
    setTags([]);
    focus = 0;
    focusStop();
    say("Cleared.");
  }

  const ACTIONS: Readonly<Record<Action, () => void>> = {
    capture: () => void submit(),
    leave: () => {
      keep();
      settled = true;
      void finish().then(leave);
    },
    next: () => move(1),
    previous: () => move(-1),
    edit: () => void pick("edit"),
    find: () => void pick("find"),
    open: () => void pick("open"),
    clipboard: () => void pick("clipboard"),
    clear: () => undefined,
  };

  function handled(key: KeyEvent): boolean {
    const action = actionOf(key);
    const wasArmed = armed;
    const pressed = clearing(armed, action);
    armed = pressed.armed;
    if (pressed.clear) clear();
    else if (armed)
      say("^D again clears the note, the tags and the attachments.");
    else if (wasArmed) say("");
    if (action !== undefined) {
      ACTIONS[action]();
      return true;
    }
    const at = current();
    if (at.kind === "tags") return onTags(key);
    if (at.kind === "field") return onField(key, at.key);
    if (at.kind === "files") return onFiles(key);
    return false;
  }

  renderer.keyInput.on("keypress", (key: KeyEvent) => {
    if (busy || settled || handled(key)) {
      key.preventDefault();
      key.stopPropagation();
    }
  });

  renderer.keyInput.on("paste", (event: PasteEvent) => {
    if (busy || settled) return;
    const text = new TextDecoder().decode(event.bytes);
    // A terminal that pastes only words sends nothing for a picture.
    if (text === "") void pick("clipboard");
    else if (!pastedIn(text)) return;
    event.preventDefault();
    event.stopPropagation();
  });

  note.onContentChange = keep;
  tagInput.on(InputRenderableEvents.INPUT, () => {
    startChoice();
    draw();
  });

  // A name a terminal's own key mappings can match this window by.
  renderer.setTerminalTitle("notemap");
  renderer.on("resize", draw);
  note.focus();
  note.gotoBufferEnd();
  if (draft.gone.length > 0) {
    say(`Gone since the draft was kept: ${draft.gone.map(named).join(", ")}`);
  }
  draw();

  void (async () => {
    const store = context.store();
    const [inUse, held, refused] = await Promise.all([
      store.readTags().catch(() => []),
      store.readTemplates().catch(() => []),
      refusedIn(store).catch(() => 0),
    ]);
    templates = held;
    offeredTags = offered(
      inUse.map((one) => one.name),
      held,
    );
    if (settled) return;
    if (refused > 0 && notice.content.toString() === "") {
      say(refusedSaid(refused));
    }
    for (const tag of tags) askPool(tag);
    rebuildFields();
  })();

  return left;
}
