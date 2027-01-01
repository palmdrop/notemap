import { describe, expect, it, vi } from "vitest";

import { dispatch } from "./dispatch";
import { chordFor } from "./binding.svelte";
import type { CommandId } from "./catalogue";
import type { Command } from "./command";

function keydown(init: KeyboardEventInit, target?: EventTarget): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { ...init, cancelable: true });
  if (target !== undefined) {
    Object.defineProperty(event, "target", { value: target });
  }
  return event;
}

function run(id: CommandId): Command {
  return { id, run: vi.fn() };
}

describe("resolving a chord against the stack", () => {
  it("leaves a press to an open dialog, wherever the focus is", () => {
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);

    const found = dispatch(
      keydown({ key: "Escape" }, document.body),
      [() => [run("back")]],
      chordFor,
    );

    expect(found).toBeUndefined();
    dialog.remove();
  });

  it("leaves a press to a question drawn without a dialog element", () => {
    const question = document.createElement("div");
    question.setAttribute("aria-modal", "true");
    document.body.append(question);

    const found = dispatch(
      keydown({ key: "k", ctrlKey: true }, document.body),
      [() => [run("command-palette")]],
      chordFor,
    );

    expect(found).toBeUndefined();
    question.remove();
  });

  it("passes over a command with nothing to pick from", () => {
    const empty: Command = { id: "discard", choices: [] };
    const press = () => new KeyboardEvent("keydown", { key: "D" });

    expect(dispatch(press(), [() => [empty]], chordFor)).toBeUndefined();
    const under = run("discard");
    expect(dispatch(press(), [() => [under], () => [empty]], chordFor)).toBe(
      under,
    );
  });

  it("takes the top-most layer's live command whose binding matches", () => {
    const bottom = [run("discard")];
    const top = [run("discard")];

    const found = dispatch(
      new KeyboardEvent("keydown", { key: "D" }),
      [() => bottom, () => top],
      chordFor,
    );

    expect(found).toBe(top[0]);
  });

  it("falls to a lower layer where the top has no live match", () => {
    const bottom = [run("discard")];
    const top: Command[] = [
      {
        id: "discard",
        refusal: "already discarded",
        run: vi.fn(),
      },
    ];

    const found = dispatch(
      new KeyboardEvent("keydown", { key: "D" }),
      [() => bottom, () => top],
      chordFor,
    );

    expect(found).toBe(bottom[0]);
  });

  it("answers nothing where no layer has a live match", () => {
    const found = dispatch(
      new KeyboardEvent("keydown", { key: "z" }),
      [() => [run("discard")]],
      chordFor,
    );

    expect(found).toBeUndefined();
  });
});

describe("the caret's own two rules", () => {
  it("does not fire a command while a field has the caret", () => {
    const input = document.createElement("input");
    const found = dispatch(
      keydown({ key: "D" }, input),
      [() => [run("discard")]],
      chordFor,
    );

    expect(found).toBeUndefined();
  });

  it("fires a command that says whileWriting, from a field", () => {
    const input = document.createElement("input");
    const route: Command = {
      id: "commit",
      whileWriting: true,
      run: vi.fn(),
    };

    const found = dispatch(
      keydown({ key: "Enter", metaKey: true }, input),
      [() => [route]],
      chordFor,
    );

    expect(found).toBe(route);
  });

  const field = (made: string): HTMLElement => {
    const element = document.createElement(made);
    if (made === "div") {
      Object.defineProperty(element, "isContentEditable", { value: true });
    }
    return element;
  };
  const opens: Command = {
    id: "command-palette",
    whileWriting: true,
    run: vi.fn(),
  };

  it.each(["input", "textarea", "select", "div"])(
    "leaves a key of one character to a field, whatever its command says: %s",
    (made) => {
      const press = (target: EventTarget) =>
        dispatch(keydown({ key: "p" }, target), [() => [opens]], () => "p");

      expect(press(field(made))).toBeUndefined();
      expect(press(document.body)).toBe(opens);
    },
  );

  it.each([
    [{ key: "Enter" }, "enter"],
    [{ key: "Backspace" }, "backspace"],
    [{ key: "ArrowDown", shiftKey: true }, "shift+arrowdown"],
    [{ key: "Backspace", ctrlKey: true }, "mod+backspace"],
    [{ key: "ArrowLeft", altKey: true }, "alt+arrowleft"],
    [{ key: "Home", ctrlKey: true, shiftKey: true }, "mod+shift+home"],
  ])("leaves a field the keys it writes with: %j", (init, held) => {
    const found = dispatch(
      keydown(init, field("textarea")),
      [() => [opens]],
      () => held,
    );
    expect(found).toBeUndefined();
  });

  it.each([
    [{ key: "p", ctrlKey: true }, "mod+p"],
    [{ key: "F2" }, "f2"],
  ])("fires from a field on a key it has no use for: %j", (init, held) => {
    const found = dispatch(
      keydown(init, field("textarea")),
      [() => [opens]],
      () => held,
    );
    expect(found).toBe(opens);
  });

  it("leaves the field on the first escape, reaching no command", () => {
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();

    const event = keydown({ key: "Escape" }, input);
    const found = dispatch(
      event,
      [() => [{ id: "back", run: vi.fn() }]],
      chordFor,
    );

    expect(found).toBeUndefined();
    expect(document.activeElement).not.toBe(input);
    expect(event.defaultPrevented).toBe(true);

    input.remove();
  });

  it("reaches the surface's own escape once the caret is no longer in a field", () => {
    const back: Command = { id: "back", run: vi.fn() };

    const found = dispatch(
      keydown({ key: "Escape" }, document.body),
      [() => [back]],
      chordFor,
    );

    expect(found).toBe(back);
  });
});

describe("what already has the press", () => {
  it("leaves a key a control answered for alone", () => {
    const event = keydown({ key: "D" });
    event.preventDefault();

    expect(dispatch(event, [() => [run("discard")]], chordFor)).toBeUndefined();
  });

  it("leaves ⏎ to the control the browser is about to click", () => {
    const button = document.createElement("button");
    const select: Command = { id: "select", run: vi.fn() };

    expect(
      dispatch(keydown({ key: "Enter" }, button), [() => [select]], chordFor),
    ).toBeUndefined();
  });
});
