import type { Delivery } from "@notemap/core";
import {
  APPEND,
  CREATE,
  CREATE_OR_APPEND,
  deriveFilename,
  folderModeOf,
  insertUnder,
  numbered,
  type Note,
} from "@notemap/output-markdown";

import { Refused, Unreachable } from "../errors";
import {
  assetNameOf,
  assetNames,
  besideTaken,
  insideTheDestination,
  missingFolder,
} from "../naming";
import { folderOf, fresh, renderInto, said, whole, type Wiring } from "../note";
import {
  appendTarget,
  createOrAppendTarget,
  createTarget,
  type Within,
} from "../targets";
import type { Located, Medium } from "./medium";

/** What this delivery put there: for an append into a note that was there, what was inserted. */
export type Landed = {
  readonly pointer: string;
  readonly written: string;
  /** What the rendering could not carry, where it could not carry everything. */
  readonly dropped?: string;
};

export type Through<Path extends Located, Version> = {
  readonly medium: Medium<Path, Version>;
  readonly wiring: Wiring;
  readonly delivery: Delivery;
  readonly signal?: AbortSignal | undefined;
};

export async function createNote<Path extends Located, Version>(
  through: Through<Path, Version>,
): Promise<Landed> {
  const { medium, delivery, signal } = through;
  const note = await locateNote(through, createTargetOf(delivery));
  await refuseTaken(through, note);
  await requireFolder(through, note);

  const rendered = render(through, note);
  const file = whole(rendered);

  await placeAssets(through, note);
  if ((await medium.create(note, file, signal)) === "taken") {
    throw new Refused(`${note.relative} is already there`);
  }
  return { pointer: note.relative, written: file, ...said(rendered) };
}

export async function appendToNote<Path extends Located, Version>(
  through: Through<Path, Version>,
): Promise<Landed> {
  const { path, ...within } = appendTarget(through.delivery);
  return append(through, path, within);
}

/**
 * Composed of the other two rather than deciding anything of its own: a note
 * that is not there is what appending already creates. What this capability
 * adds is *when* the choice is made — here, against the vault as it is.
 */
export async function createOrAppendToNote<Path extends Located, Version>(
  through: Through<Path, Version>,
): Promise<Landed> {
  const place = createOrAppendTarget(through.delivery);
  return place.filename === undefined
    ? createBesideTaken(through, place.directory, place.heading)
    : append(through, under(place.directory, place.filename), place);
}

/** How many times an append reads a note again after losing it to somebody else's write. */
export const TRIES = 4;

/**
 * A note somebody else wrote between the read and the write is read again in
 * the same attempt: a note open in a sync client is written often, and the
 * runner's backoff would spend its attempts on that.
 */
async function append<Path extends Located, Version>(
  through: Through<Path, Version>,
  target: string,
  { heading, at }: Within,
): Promise<Landed> {
  const { medium, signal } = through;
  const note = await locateNote(through, target);
  await requireFolder(through, note);

  const rendered = render(through, note);
  let placed = false;

  for (let tried = 1; tried <= TRIES; tried += 1) {
    const there = await noteAt(through, note);
    const existing = there ? await medium.read(note, signal) : undefined;

    if (!placed) await placeAssets(through, note);
    placed = true;

    if (existing === undefined) {
      const file = fresh(rendered, heading);
      if ((await medium.create(note, file, signal)) === "written") {
        return { pointer: note.relative, written: file, ...said(rendered) };
      }
      continue;
    }

    const { file, inserted } = insertUnder(
      existing.text,
      rendered.body,
      heading,
      at,
    );
    const replaced = await medium.replace(note, file, existing.version, signal);
    if (replaced === "written") {
      return { pointer: note.relative, written: inserted, ...said(rendered) };
    }
  }

  throw new Unreachable(
    `${note.relative} was written by somebody else during each of ${String(TRIES)} tries`,
  );
}

/**
 * The first of `name`, `name-1`, … that `besideTaken` lets this delivery's
 * note have. A name taken between its read and its write is walked past like
 * one that was taken all along.
 */
async function createBesideTaken<Path extends Located, Version>(
  through: Through<Path, Version>,
  directory: string,
  heading?: string,
): Promise<Landed> {
  const { medium, delivery, signal } = through;
  const derived = deriveFilename(delivery);
  let placed = false;

  for (let step = 0; ; step += 1) {
    const note = await locateNote(
      through,
      under(directory, numbered(derived, step)),
    );
    if (step === 0) await requireFolder(through, note);

    const found = await medium.look(note, signal);
    if (found !== undefined && found.kind !== "file") continue;

    const rendered = render(through, note);
    const file = fresh(rendered, heading);
    const existing =
      found === undefined ? undefined : await medium.read(note, signal);
    const taken = besideTaken(existing?.text, file, delivery.attempt);

    if (taken === "taken") continue;
    if (taken === "ours") {
      return { pointer: note.relative, written: file, ...said(rendered) };
    }

    if (!placed) await placeAssets(through, note);
    placed = true;
    if ((await medium.create(note, file, signal)) === "written") {
      return { pointer: note.relative, written: file, ...said(rendered) };
    }
  }
}

/** What a delivery would write, from the reads it makes and none of its writes. */
export async function previewNote<Path extends Located, Version>(
  through: Through<Path, Version>,
): Promise<{ text: string; dropped?: string }> {
  const { delivery } = through;

  switch (delivery.capability) {
    case CREATE: {
      const note = await locateNote(through, createTargetOf(delivery));
      await refuseTaken(through, note);
      await requireFolder(through, note);
      const rendered = render(through, note);
      return { text: whole(rendered), ...said(rendered) };
    }

    case APPEND: {
      const { path, ...within } = appendTarget(delivery);
      return previewAppend(through, path, within);
    }

    case CREATE_OR_APPEND:
      return previewCreateOrAppend(through);

    default:
      throw noSuchCapability(delivery);
  }
}

export function noSuchCapability(delivery: Delivery): Refused {
  return new Refused(`no capability named ${delivery.capability}`);
}

async function previewCreateOrAppend<Path extends Located, Version>(
  through: Through<Path, Version>,
): Promise<{ text: string; dropped?: string }> {
  const place = createOrAppendTarget(through.delivery);
  if (place.filename !== undefined) {
    return previewAppend(
      through,
      under(place.directory, place.filename),
      place,
    );
  }

  // Whichever name the walk settles on, the note is new, rendered against the same folder.
  const note = await locateNote(
    through,
    under(place.directory, deriveFilename(through.delivery)),
  );
  await requireFolder(through, note);
  const rendered = render(through, note);
  return { text: fresh(rendered, place.heading), ...said(rendered) };
}

async function previewAppend<Path extends Located, Version>(
  through: Through<Path, Version>,
  target: string,
  { heading, at }: Within,
): Promise<{ text: string; dropped?: string }> {
  const note = await locateNote(through, target);
  const there = await noteAt(through, note);
  await requireFolder(through, note);
  const rendered = render(through, note);
  const existing = there
    ? await through.medium.read(note, through.signal)
    : undefined;

  return {
    text:
      existing === undefined
        ? fresh(rendered, heading)
        : insertUnder(existing.text, rendered.body, heading, at).inserted,
    ...said(rendered),
  };
}

function createTargetOf(delivery: Delivery): string {
  const { directory, filename } = createTarget(delivery);
  return under(directory, filename);
}

/** An empty directory names the root itself, and joining it blindly would make an absolute path. */
function under(directory: string, filename: string): string {
  return directory === "" ? filename : `${directory}/${filename}`;
}

async function locateNote<Path extends Located, Version>(
  through: Through<Path, Version>,
  target: string,
): Promise<Path> {
  const note = await through.medium.locate(target);
  insideTheDestination(note.relative, target);
  return note;
}

/** Whether a note is there to read; anything else standing in its place is refused. */
async function noteAt<Path extends Located, Version>(
  through: Through<Path, Version>,
  note: Path,
): Promise<boolean> {
  const found = await through.medium.look(note, through.signal);
  if (found === undefined) return false;
  if (found.kind === "file") return true;
  throw notANote(note, found.kind);
}

async function refuseTaken<Path extends Located, Version>(
  through: Through<Path, Version>,
  note: Path,
): Promise<void> {
  if (await noteAt(through, note)) {
    throw new Refused(`${note.relative} is already there`);
  }
}

function notANote(note: Located, kind: "folder" | "other"): Refused {
  return new Refused(
    kind === "folder"
      ? `${note.relative} is a folder, not a note`
      : `${note.relative} is not a note`,
  );
}

/**
 * The folder `require` asked for, where it is not there. Asked at the write
 * rather than at the decision, since a template routes against vaults that are
 * routinely asleep, and refused rather than made: a folder that moved will not
 * come back on its own.
 */
async function requireFolder<Path extends Located, Version>(
  through: Through<Path, Version>,
  note: Path,
): Promise<void> {
  if (folderModeOf(through.delivery.arguments) !== "require") return;

  const folder = through.medium.parent(note);
  const found = await through.medium.look(folder, through.signal);
  if (found?.kind === "folder") return;

  throw new Refused(missingFolder(folderOf(note.relative)));
}

/**
 * Before the note that links them: one written before a note that then loses
 * a race is left behind, in exchange for never overwriting. A name that is
 * taken is this asset already there, since the name is its content's digest.
 */
async function placeAssets<Path extends Located, Version>(
  through: Through<Path, Version>,
  note: Path,
): Promise<void> {
  const { medium, delivery, signal } = through;
  const folder = medium.parent(note);

  for (const each of delivery.assets) {
    await medium.create(
      medium.child(folder, assetNameOf(each)),
      await each.open(signal),
      signal,
    );
  }
}

function render<Path extends Located, Version>(
  through: Through<Path, Version>,
  note: Path,
): Note {
  return renderInto(
    through.wiring,
    through.delivery,
    folderOf(note.relative),
    assetNames(through.delivery.assets),
  );
}
