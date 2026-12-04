import type { AskedField, Attachable } from "@notemap/capture";
import {
  BoxRenderable,
  InputRenderable,
  TextareaRenderable,
  TextRenderable,
  type RenderContext,
} from "@opentui/core";

export const ACCENT = "cyan";
export const QUIET = "gray";
export const LABEL = 8;

const HELP = [
  "^S capture",
  "Esc keep",
  "Tab next",
  "^E editor",
  "^F find",
  "^O open",
  "^V clipboard",
  "^D clear",
];

export const named = (file: Attachable): string =>
  typeof file === "string" ? (file.split("/").at(-1) ?? file) : file.name;

function row(ctx: RenderContext, label: string): BoxRenderable {
  const line = new BoxRenderable(ctx, { flexDirection: "row", height: 1 });
  line.add(
    new TextRenderable(ctx, { content: label.padEnd(LABEL), fg: QUIET }),
  );
  return line;
}

/** One asked field: its label, where its value is typed, and the line its offers are drawn on. */
export type FieldRow = {
  readonly row: BoxRenderable;
  readonly input: InputRenderable;
  readonly hints: TextRenderable;
};

export function fieldRow(
  ctx: RenderContext,
  field: AskedField,
  value: string,
): FieldRow {
  const line = row(ctx, field.label.slice(0, LABEL - 1));
  const input = new InputRenderable(ctx, {
    value,
    placeholder: field.default ?? `choose ${field.label}`,
    flexGrow: 1,
  });
  line.add(input);
  line.add(new TextRenderable(ctx, { content: ` ${field.tag}`, fg: QUIET }));
  const hints = new TextRenderable(ctx, { content: "", fg: QUIET, height: 1 });
  return { row: line, input, hints };
}

/** The box's renderables, top to bottom, under `root`. */
export function laidOut(ctx: RenderContext, text: string) {
  const root = new BoxRenderable(ctx, {
    flexDirection: "column",
    width: "100%",
    height: "100%",
    paddingX: 1,
  });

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
    initialValue: text,
    placeholder: "What's on your mind?",
    flexGrow: 1,
  });
  noteBox.add(note);
  root.add(noteBox);

  const tagRow = row(ctx, "tags");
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

  const filesText = new TextRenderable(ctx, { content: "", height: 1 });
  root.add(filesText);
  const notice = new TextRenderable(ctx, {
    content: "",
    fg: ACCENT,
    wrapMode: "word",
  });
  root.add(notice);
  // One text a hint, so a narrow window wraps between them and never inside one.
  const help = new BoxRenderable(ctx, {
    flexDirection: "row",
    flexWrap: "wrap",
  });
  for (const hint of HELP) {
    help.add(
      new TextRenderable(ctx, { content: hint, fg: QUIET, marginRight: 3 }),
    );
  }
  root.add(help);

  return {
    root,
    note,
    chosenText,
    tagInput,
    tagHints,
    fieldRows,
    filesText,
    notice,
  };
}
