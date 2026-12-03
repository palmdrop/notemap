import { join } from "node:path";

import {
  askedFor,
  capturing,
  described,
  type AskedField,
  type Attachable,
} from "@notemap/capture";
import type { RoutingTemplate } from "@notemap/client";
import {
  BoxRenderable,
  createCliRenderer,
  InputRenderable,
  InputRenderableEvents,
  TextareaRenderable,
  TextRenderable,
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
import { offered } from "#commands/tags";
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
import { suggested } from "./suggest";

const ACCENT = "cyan";
const QUIET = "gray";
const LABEL = 8;
const SIGNALS = ["SIGHUP", "SIGTERM", "SIGINT"] as const;

// No-break spaces hold a key to its word where the line wraps.
const HELP = [
  "^S capture",
  "Esc keep",
  "Tab next",
  "^E editor",
  "^F find",
  "^O open",
  "^V clipboard",
  "^D clear",
]
  .map((hint) => hint.replace(" ", "\u00a0"))
  .join("   ");

const named = (file: Attachable) =>
  typeof file === "string" ? (file.split("/").at(-1) ?? file) : file.name;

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
  let choice = 0;
  let picked = 0;
  let busy = false;
  let settled = false;
  let clearing = false;

  const root = new BoxRenderable(ctx, {
    flexDirection: "column",
    width: "100%",
    height: "100%",
    paddingX: 1,
  });
  renderer.root.add(root);

  const noteBox = new BoxRenderable(ctx, {
    border: true,
    borderStyle: "rounded",
    title: " note ",
    borderColor: QUIET,
    focusedBorderColor: ACCENT,
    flexGrow: 1,
    minHeight: 4,
  });
  const note = new TextareaRenderable(ctx, {
    initialValue: draft.text,
    placeholder: "What's on your mind?",
    flexGrow: 1,
  });
  noteBox.add(note);
  root.add(noteBox);

  const row = (label: string) => {
    const line = new BoxRenderable(ctx, {
      flexDirection: "row",
      height: 1,
    });
    line.add(
      new TextRenderable(ctx, { content: label.padEnd(LABEL), fg: QUIET }),
    );
    return line;
  };

  const tagRow = row("tags");
  const chosenText = new TextRenderable(ctx, { content: "", fg: ACCENT });
  const tagInput = new InputRenderable(ctx, {
    placeholder: "type a tag",
    flexGrow: 1,
  });
  tagRow.add(chosenText);
  tagRow.add(tagInput);
  root.add(tagRow);
  const tagHints = new TextRenderable(ctx, {
    content: "",
    fg: QUIET,
    height: 1,
  });
  root.add(tagHints);

  const fieldRows = new BoxRenderable(ctx, { flexDirection: "column" });
  root.add(fieldRows);
  const inputs = new Map<
    string,
    { row: BoxRenderable; input: InputRenderable; hints: TextRenderable }
  >();

  const filesText = new TextRenderable(ctx, { content: "", height: 1 });
  root.add(filesText);
  const notice = new TextRenderable(ctx, {
    content: "",
    fg: ACCENT,
    wrapMode: "word",
  });
  root.add(notice);
  root.add(
    new TextRenderable(ctx, { content: HELP, fg: QUIET, wrapMode: "word" }),
  );

  type Stop =
    | { kind: "note" }
    | { kind: "tags" }
    | { kind: "field"; key: string }
    | { kind: "files" };

  const stops = (): Stop[] => [
    { kind: "note" },
    { kind: "tags" },
    ...fields.map((one) => ({ kind: "field" as const, key: keyOf(one) })),
    ...(files.length === 0 ? [] : [{ kind: "files" as const }]),
  ];
  const current = (): Stop =>
    stops()[Math.min(focus, stops().length - 1)] ?? { kind: "note" };

  function say(line: string): void {
    notice.content = line;
  }

  const keep = () => {
    if (settled) return;
    shelf.keep({
      text: note.plainText,
      tags,
      files: files.filter((file) => typeof file === "string"),
    });
  };

  function hintsFor(
    values: readonly string[],
    typed: string,
    taken: readonly string[] = [],
  ) {
    const offeredNow = suggested(values, typed, taken);
    choice = Math.min(choice, Math.max(offeredNow.length - 1, 0));
    return {
      offeredNow,
      line: offeredNow
        .map((one, at) => (at === choice ? `[${one}]` : one))
        .join("  "),
    };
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

  function focusStop(): void {
    const at = current();
    if (at.kind === "note") note.focus();
    else if (at.kind === "tags") tagInput.focus();
    else if (at.kind === "field") inputs.get(at.key)?.input.focus();
    else renderer.currentFocusedRenderable?.blur();
    choice = 0;
    draw();
  }

  function move(by: number): void {
    const count = stops().length;
    focus = (Math.min(focus, count - 1) + by + count) % count;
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
      const line = row(one.label.slice(0, LABEL - 1));
      const input = new InputRenderable(ctx, {
        value: given.get(key) ?? "",
        placeholder: one.default ?? `choose ${one.label}`,
        flexGrow: 1,
      });
      input.on(InputRenderableEvents.INPUT, () => {
        given.set(key, input.value);
        choice = 0;
        draw();
      });
      line.add(input);
      line.add(new TextRenderable(ctx, { content: ` ${one.tag}`, fg: QUIET }));
      const hints = new TextRenderable(ctx, {
        content: "",
        fg: QUIET,
        height: 1,
      });
      fieldRows.add(line);
      fieldRows.add(hints);
      inputs.set(key, { row: line, input, hints });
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
        if (config.url === undefined) return;
        const client = context.ask(config);
        try {
          asked.set(tag, await askedFor(client, tag, template));
          if (!settled) rebuildFields();
        } finally {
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
    choice = 0;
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

  /** Runs a tool that takes the terminal while the box steps aside. */
  async function aside<T>(tool: () => Promise<T>): Promise<T> {
    await renderer.suspend();
    try {
      return await tool();
    } finally {
      await renderer.resume();
    }
  }

  async function open(): Promise<void> {
    const { picker = "dialog" } = await context.config();
    if (picker !== "dialog") {
      attach(await aside(() => managedFiles(picker, context.run)));
      return;
    }
    say("Choosing in the file dialog…");
    attach(await dialogFiles(place, context.run));
    if (notice.content.toString() === "Choosing in the file dialog…") say("");
  }

  async function clipboard(): Promise<void> {
    const picture = await context.clipboard();
    if (picture === undefined) {
      say("There is no picture on the clipboard.");
      return;
    }
    // Held as a file, so the draft keeps it; held in memory where it cannot be.
    attach([await shelf.hold(picture).catch(() => picture)]);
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
    if (key.name === "up" || key.name === "down") {
      const count = Math.max(offeredNow.length, 1);
      choice = (choice + (key.name === "down" ? 1 : count - 1)) % count;
      draw();
      return true;
    }
    if (key.name === "return") {
      if (typed.trim() === "") move(1);
      else if (offeredTags.includes(typed.trim()) || offeredNow.length === 0)
        addTag(typed);
      else addTag(offeredNow[choice] ?? typed);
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
    const field = fields.find((one) => keyOf(one) === at);
    const held = inputs.get(at);
    if (field === undefined || held === undefined) return false;
    const { offeredNow } = hintsFor(valuesOf(field), held.input.value);
    if (key.name === "up" || key.name === "down") {
      const count = Math.max(offeredNow.length, 1);
      choice = (choice + (key.name === "down" ? 1 : count - 1)) % count;
      draw();
      return true;
    }
    if (key.name === "return") {
      const typed = held.input.value.trim();
      const chosen = offeredNow[choice];
      if (chosen !== undefined && !valuesOf(field).includes(typed)) {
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
      picked = Math.max(picked - 1, 0);
    else if (key.name === "right" || key.name === "down") {
      picked = Math.min(picked + 1, files.length - 1);
    } else if (key.name === "backspace" || key.name === "delete") {
      files = files.filter((_, at) => at !== picked);
      picked = Math.max(Math.min(picked, files.length - 1), 0);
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

  function handled(key: KeyEvent): boolean {
    const armed = clearing;
    clearing = false;
    if (key.ctrl && key.name === "d") {
      if (armed) clear();
      else {
        clearing = true;
        say("^D again clears the note, the tags and the attachments.");
      }
      return true;
    }
    if (armed) say("");
    if (key.ctrl && (key.name === "s" || key.name === "return")) {
      void submit();
      return true;
    }
    if (key.name === "escape" || (key.ctrl && key.name === "c")) {
      keep();
      settled = true;
      void finish().then(leave);
      return true;
    }
    if (key.name === "tab") {
      move(key.shift ? -1 : 1);
      return true;
    }
    if (key.ctrl && key.name === "e") {
      void pick("edit");
      return true;
    }
    if (key.ctrl && key.name === "f") {
      void pick("find");
      return true;
    }
    if (key.ctrl && key.name === "o") {
      void pick("open");
      return true;
    }
    if (key.ctrl && key.name === "v") {
      void pick("clipboard");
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
    const pasted = pastedFiles(
      new TextDecoder().decode(event.bytes),
      place.home,
    );
    if (pasted === undefined) return;
    attach(pasted);
    event.preventDefault();
    event.stopPropagation();
  });

  note.onContentChange = keep;
  tagInput.on(InputRenderableEvents.INPUT, () => {
    choice = 0;
    draw();
  });

  note.focus();
  note.gotoBufferEnd();
  if (draft.gone.length > 0) {
    say(`Gone since the draft was kept: ${draft.gone.map(named).join(", ")}`);
  }
  draw();

  void (async () => {
    const store = context.store();
    const [inUse, held] = await Promise.all([
      store.readTags().catch(() => []),
      store.readTemplates().catch(() => []),
    ]);
    templates = held;
    offeredTags = offered(inUse, held);
    if (settled) return;
    for (const tag of tags) askPool(tag);
    rebuildFields();
  })();

  return left;
}
