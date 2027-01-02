import type { CommandId } from "./catalogue";
import { activates, chord, types, writing } from "./keys";
import type { Command } from "./command";
import { dialogOf } from "./stack.svelte";

/** What a press belongs to while it is open, a question drawn without a `<dialog>` included. */
const MODAL = 'dialog[open], [aria-modal="true"]';

type Layers = readonly (() => readonly Command[])[];

/**
 * The layers a press can reach: the page's while nothing is open over it, and
 * a dialog's own while it is the only one. A question asked over a dialog has
 * the press as one over the page has it, and so does a dialog publishing nothing.
 */
function reached(layers: Layers): Layers | undefined {
  const open = [...document.querySelectorAll(MODAL)];
  if (open.length > 1) return undefined;
  const live = layers.filter((get) => dialogOf(get) === open[0]);
  return open.length === 1 && live.length === 0 ? undefined : live;
}

/** Whether a press reaches what this surface publishes, as nothing is open over it. */
export function reaches(get: Layers[number], published: Layers): boolean {
  return reached(published)?.includes(get) === true;
}

/** Whether there is anything to take: not one refused, nor one with nothing to pick from. */
function takeable(command: Command): boolean {
  return (
    command.refusal === undefined &&
    !("choices" in command && command.choices.length === 0)
  );
}

/**
 * Resolves one keydown against however many layers are live, top-most last.
 * Four rules live here rather than in any command, none being about a deed:
 * whatever has the press already keeps it, a press while a dialog is open
 * reaches the commands published in it and no others, a chord does not fire
 * while a field has the caret unless its command says `whileWriting` and the
 * chord is none the field takes itself, and `esc` in a field leaves the field
 * instead of reaching anything.
 */
export function dispatch(
  event: KeyboardEvent,
  published: Layers,
  chordFor: (id: CommandId) => string | undefined,
): Command | undefined {
  // A field that kept the press, a control the browser is about to click:
  // either has taken the press, and a command taking it too would act twice
  // on one of them.
  if (event.defaultPrevented || activates(event)) return undefined;
  const layers = reached(published);
  if (layers === undefined) return undefined;

  const key = chord(event);
  const inField = writing(event.target);

  if (inField && key === "escape") {
    event.target.blur();
    event.preventDefault();
    return undefined;
  }

  for (let at = layers.length - 1; at >= 0; at -= 1) {
    const get = layers[at];
    if (get === undefined) continue;

    const found = get().find(
      (command) =>
        chordFor(command.id) === key &&
        takeable(command) &&
        (!inField || (command.whileWriting === true && !types(key))),
    );
    if (found === undefined) continue;

    event.preventDefault();
    return found;
  }

  return undefined;
}
