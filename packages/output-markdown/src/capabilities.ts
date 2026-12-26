import {
  ASKABLE_FIELD,
  ASKABLE_GIVEN_FIELD,
  CARRIES,
  CARRIES_ASSETS,
  FOLDER_ARGUMENT,
  PATH_FIELD,
} from "@notemap/core";
import type {
  Capability,
  CapabilityName,
  JsonObject,
  JsonSchema,
  PayloadTypeName,
} from "@notemap/core";

import { CONVERSION, CONVERSION_ARGUMENT } from "./conversion";
import type { FirstOrLast } from "./sections";
import { HEADING, HEADING_NOTE } from "./headings";
import { FRONTMATTER, FRONTMATTER_MODE } from "./frontmatter";
import {
  HASHTAGS,
  HASHTAGS_ARGUMENT,
  TRIGGER_TAGS,
  TRIGGER_TAGS_ARGUMENT,
} from "./tags";

export const CREATE = "create" as CapabilityName;
export const APPEND = "append" as CapabilityName;
export const CREATE_OR_APPEND = "create-or-append" as CapabilityName;
export const PLACE_ASSETS = "place-assets" as CapabilityName;

export type CapabilitiesOptions = {
  readonly accepts: readonly PayloadTypeName[];
  /**
   * Whether the field naming the place carries `ASKABLE_FIELD`. A kind
   * that cannot enumerate what it holds says no, and the composer draws no
   * browse button for an answer it would refuse.
   */
  readonly browsable: boolean;
};

/**
 * Whether a folder that is not there is made or refused. Orthogonal to what the
 * capability does, so it is the same field on all three: the outcome a person
 * wants is a note in a folder either way, and this is a condition about the
 * world rather than a fourth outcome.
 *
 * `create` is the default, so every decision made before this existed is
 * unchanged. A template's `establish` never reaches here — it resolves to one
 * of these two when the decision is made.
 *
 * The fields this is *about* are marked with `PATH_FIELD` below, each with the
 * part of the path it holds, so whatever has to check a folder reads them
 * rather than knowing these three capabilities by name.
 */
const FOLDER_MODE = {
  type: "string",
  enum: ["create", "require"],
  default: "create",
  title: "if missing",
  description:
    "Whether a folder that is not there is made, or the delivery refused.",
} as const;

export const FIRST_OR_LAST = "at";

/** `last` is the default, so a template or record from before this lands where it always did. */
const FIRST_OR_LAST_ARGUMENT = {
  type: "string",
  enum: ["first", "last"],
  default: "last",
  title: "at",
  description:
    "Whether the item lands first or last: under the heading, or in the whole note where there is none.",
} as const;

/** An absent or empty `directory` names the root itself; an absent `filename` is derived. */
function createFileArguments(browsable: boolean): JsonSchema {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      directory: {
        type: "string",
        title: "Folder",
        description: "Where the note is created, relative to the vault's root.",
        [PATH_FIELD]: "folders",
        ...(browsable ? { [ASKABLE_FIELD]: true } : {}),
      },
      filename: {
        type: "string",
        minLength: 1,
        title: "Filename",
        description:
          "The note's filename. Left blank, one is derived from the item.",
        [PATH_FIELD]: "leaf",
      },
      [FOLDER_ARGUMENT]: FOLDER_MODE,
      [CONVERSION]: CONVERSION_ARGUMENT,
      [FRONTMATTER]: FRONTMATTER_MODE,
      [HASHTAGS]: HASHTAGS_ARGUMENT,
      [TRIGGER_TAGS]: TRIGGER_TAGS_ARGUMENT,
    },
  };
}

/** Which headings a note has depends on which note, so a browse for one carries the path. */
function headingAskable(browsable: boolean): JsonObject {
  return browsable
    ? { [ASKABLE_FIELD]: true, [ASKABLE_GIVEN_FIELD]: [HEADING_NOTE] }
    : {};
}

/** `heading` absent appends to the whole file. */
function appendToFileArguments(browsable: boolean): JsonSchema {
  return {
    type: "object",
    required: ["path"],
    additionalProperties: false,
    properties: {
      path: {
        type: "string",
        minLength: 1,
        title: "Note",
        description:
          "The note to append to, relative to the vault's root. Created if it does not exist.",
        [PATH_FIELD]: true,
        ...(browsable ? { [ASKABLE_FIELD]: true } : {}),
      },
      heading: {
        type: "string",
        minLength: 1,
        title: "Heading",
        description:
          "The heading to append under. Left blank, the item is appended to the whole note.",
        ...headingAskable(browsable),
      },
      [FIRST_OR_LAST]: FIRST_OR_LAST_ARGUMENT,
      [FOLDER_ARGUMENT]: FOLDER_MODE,
      [CONVERSION]: CONVERSION_ARGUMENT,
      [FRONTMATTER]: FRONTMATTER_MODE,
      [HASHTAGS]: HASHTAGS_ARGUMENT,
      [TRIGGER_TAGS]: TRIGGER_TAGS_ARGUMENT,
    },
  };
}

/**
 * One field for what the composer types as one line. A trailing `/` names a
 * folder and the filename is derived; anything else names the file. The slash
 * is what answers *is `drafts` a new folder or a new extensionless file* when
 * nothing is there to look at.
 */
function createOrAppendFileArguments(browsable: boolean): JsonSchema {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      path: {
        type: "string",
        title: "place",
        description:
          "The note, relative to the vault's root. Ending in `/` names a folder, and the filename is derived.",
        [PATH_FIELD]: true,
        ...(browsable ? { [ASKABLE_FIELD]: true } : {}),
      },
      heading: {
        type: "string",
        minLength: 1,
        title: "under",
        description:
          "The heading to append under, where the note is already there. Left blank, the item is appended to the whole of it.",
        ...headingAskable(browsable),
      },
      [FIRST_OR_LAST]: FIRST_OR_LAST_ARGUMENT,
      [FOLDER_ARGUMENT]: FOLDER_MODE,
      [CONVERSION]: CONVERSION_ARGUMENT,
      [FRONTMATTER]: FRONTMATTER_MODE,
      [HASHTAGS]: HASHTAGS_ARGUMENT,
      [TRIGGER_TAGS]: TRIGGER_TAGS_ARGUMENT,
    },
  };
}

/** No note is written, so nothing a note is shaped by is asked for. */
function placeAssetsArguments(browsable: boolean): JsonSchema {
  return {
    type: "object",
    additionalProperties: false,
    [CARRIES]: CARRIES_ASSETS,
    properties: {
      directory: {
        type: "string",
        title: "Folder",
        description:
          "Where the attachments are placed, relative to the vault's root.",
        [PATH_FIELD]: "folders",
        ...(browsable ? { [ASKABLE_FIELD]: true } : {}),
      },
      [FOLDER_ARGUMENT]: FOLDER_MODE,
    },
  };
}

export function capabilitiesFor({
  accepts,
  browsable,
}: CapabilitiesOptions): readonly Capability[] {
  return [
    {
      name: CREATE_OR_APPEND,
      accepts,
      argumentsSchema: createOrAppendFileArguments(browsable),
    },
    {
      name: CREATE,
      accepts,
      argumentsSchema: createFileArguments(browsable),
    },
    {
      name: APPEND,
      accepts,
      argumentsSchema: appendToFileArguments(browsable),
    },
    {
      name: PLACE_ASSETS,
      accepts,
      argumentsSchema: placeAssetsArguments(browsable),
    },
  ];
}

/** The two values that reach an adapter. `establish` is the template's alone. */
export type FolderMode = "create" | "require";

export type CreateFileArguments = {
  readonly directory: string;
  readonly filename?: string;
  readonly folder: FolderMode;
};

export type AppendToFileArguments = {
  readonly path: string;
  readonly heading?: string;
  readonly at: FirstOrLast;
  readonly folder: FolderMode;
};

export type PlaceAssetsArguments = {
  /** Empty names the root itself. */
  readonly directory: string;
  readonly folder: FolderMode;
};

export type CreateOrAppendFileArguments = {
  /** Ending in `/`, or empty, names a folder; the filename is then derived. */
  readonly path: string;
  readonly heading?: string;
  readonly at: FirstOrLast;
  readonly folder: FolderMode;
};

/** Read rather than cast: a schema that passed once is not a type, and a record holds JSON. */
export function asCreateFileArguments(
  args: JsonObject,
): CreateFileArguments | undefined {
  const directory = args["directory"];
  const filename = args["filename"];

  if (directory !== undefined && typeof directory !== "string") {
    return undefined;
  }
  if (filename !== undefined && typeof filename !== "string") return undefined;

  const folder = folderModeOf(args);
  if (folder === undefined) return undefined;

  return {
    directory: directory ?? "",
    ...(filename === undefined ? {} : { filename }),
    folder,
  };
}

/** Absent is `create`, which is what every file-writing capability did before this. */
export function folderModeOf(args: JsonObject): FolderMode | undefined {
  const folder = args[FOLDER_ARGUMENT];
  if (folder === undefined) return "create";
  return folder === "create" || folder === "require" ? folder : undefined;
}

/** Absent is `last`, which is where every append landed before this. */
export function firstOrLastOf(args: JsonObject): FirstOrLast | undefined {
  const at = args[FIRST_OR_LAST];
  if (at === undefined) return "last";
  return at === "first" || at === "last" ? at : undefined;
}

export function asCreateOrAppendFileArguments(
  args: JsonObject,
): CreateOrAppendFileArguments | undefined {
  const path = args["path"];
  const heading = args["heading"];

  if (path !== undefined && typeof path !== "string") return undefined;
  if (heading !== undefined && typeof heading !== "string") return undefined;

  const folder = folderModeOf(args);
  const at = firstOrLastOf(args);
  if (folder === undefined || at === undefined) return undefined;

  return {
    path: path ?? "",
    ...(heading === undefined ? {} : { heading }),
    at,
    folder,
  };
}

export function asAppendToFileArguments(
  args: JsonObject,
): AppendToFileArguments | undefined {
  const path = args["path"];
  const heading = args["heading"];

  if (typeof path !== "string" || path === "") return undefined;
  if (heading !== undefined && typeof heading !== "string") return undefined;

  const folder = folderModeOf(args);
  const at = firstOrLastOf(args);
  if (folder === undefined || at === undefined) return undefined;

  return { path, ...(heading === undefined ? {} : { heading }), at, folder };
}

export function asPlaceAssetsArguments(
  args: JsonObject,
): PlaceAssetsArguments | undefined {
  const directory = args["directory"];
  if (directory !== undefined && typeof directory !== "string") {
    return undefined;
  }

  const folder = folderModeOf(args);
  if (folder === undefined) return undefined;

  return { directory: directory ?? "", folder };
}

/** What browsing a field offers: folders alone, folders and the notes in them, or one note's headings. */
export type Browsed = "directory" | "file" | "heading";

/**
 * Read off the capability's own schema rather than a list beside it, so a
 * capability that marks a field askable is browsed without anything else to
 * remember. A field holding folders offers folders; one holding a whole path
 * offers folders and the notes in them; a heading offers the headings of the
 * note its path names.
 */
export function browsedBy(
  capability: CapabilityName,
  field: string,
): Browsed | undefined {
  const declared = capabilitiesFor({ accepts: [], browsable: true }).find(
    (one) => one.name === capability,
  );
  const properties = declared?.argumentsSchema["properties"];
  if (properties === undefined || properties === null) return undefined;

  const held = (properties as Readonly<Record<string, JsonObject>>)[field];
  if (held?.[ASKABLE_FIELD] !== true) return undefined;

  if (held[PATH_FIELD] === "folders") return "directory";
  if (held[PATH_FIELD] === true) return "file";
  if (field === HEADING) return "heading";
  return undefined;
}
