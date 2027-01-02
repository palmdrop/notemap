import { untrack } from "svelte";
import { observed } from "$lib/client/observed.svelte";

import {
  saidAs,
  type Capability,
  type DestinationDescription,
  type Item,
  type RememberedPlace,
  type ResolvedRoutingTemplate,
  type RoutingTemplate,
} from "@notemap/client";
import { placeOf } from "@notemap/output-markdown/naming";

import { OWN_ARGUMENTS, sameArguments } from "$lib/templates/arguments";
import { carriesAssets } from "$lib/routing/capability";
import { client } from "$lib/client/client";
import { nameOf } from "$lib/destinations/destinations";
import { leafOf, type Said } from "$lib/routing/forecast";
import { folderIn, withFolder } from "$lib/routing/output";
import { placeNamed, readingOf } from "$lib/routing/routing";
import { FIRST_OR_LAST, isFirstOrLast } from "$lib/routing/vocabulary";
import {
  effectiveOf,
  fieldsOf,
  impliedOf,
  offered,
  presetsFrom,
  valuesFrom,
  type Field,
} from "$lib/destinations/schema-form";
import { whenOf } from "$lib/time/when";

/** What the typed line drives: the capability that decides at delivery. */
const CREATE_OR_APPEND = "create-or-append";
/** The one field the typed line drives. */
export const LINE_FIELD = "path";
/** Where a folder mode is carried, which core writes and no adapter names. */
const FOLDER_MODE = "folder";
/** The mode that makes the folder, which no mode at all comes to as well. */
const MAKES_FOLDER = "create";
/** The heading an append files under, which the first-or-last choice is drawn beside. */
export const HEADING_FIELD = "heading";
/** How long the note and heading stand still before what they last took is asked. */
const SETTLE_MS = 250;

/**
 * What a decision holds of the route itself, which only its own transitions
 * assign, and which `hold` and `restore` take out and put back whole.
 */
export type Held = {
  /** The template a decision started from, which the commit may carry. */
  applied: RoutingTemplate | undefined;
  /** What it resolved to, so an untouched decision commits as the template rather than as a copy of it. */
  resolved: ResolvedRoutingTemplate | undefined;
  chosen: string | undefined;
  described: DestinationDescription | undefined;
  capability: string | undefined;
  args: Readonly<Record<string, string>>;
  /** Places routed to before, for the line's greyed continuation and the count beside the name. */
  places: readonly RememberedPlace[];
  /** What committing the line now would do, which decides what else is asked. */
  forecast: "create" | "append" | undefined;
  /** Whether it would make a folder too, or nothing where nobody has looked. */
  makes: boolean | undefined;
  /** The folder a person said what to do about, were it not there. */
  folderAnswered: string | undefined;
  /**
   * Whether the form is drawn — the capability choice, the line, the fields —
   * over the read-only summary of what a taken template resolved to. A
   * destination chosen directly always wants the form; a template starts
   * read-only, since what it resolved to is already the decision.
   */
  placing: boolean;
  /** First or last was chosen here, so what the note and heading last took is not asked any more. */
  firstOrLastGiven: boolean;
  /** What the decision held before `attachments only` was taken, which `everything` gives back. */
  before:
    | {
        readonly capability: string;
        readonly args: Readonly<Record<string, string>>;
        readonly forecast: "create" | "append" | undefined;
      }
    | undefined;
};

const NOTHING: Readonly<Held> = {
  applied: undefined,
  resolved: undefined,
  chosen: undefined,
  described: undefined,
  capability: undefined,
  args: {},
  places: [],
  forecast: undefined,
  makes: false,
  folderAnswered: undefined,
  placing: true,
  firstOrLastGiven: false,
  before: undefined,
};

/**
 * A route being decided on the route page: where it goes, by which template
 * if any, what it does there and with which arguments, and the words it
 * carries. Everything the steps draw is read off it, and what is sent is
 * built from it.
 */
export class Decision {
  readonly #item: () => Item;
  readonly #destinations = observed(client.destinations.all);

  #held = $state<Held>({ ...NOTHING });
  /** Which taking an answer belongs to: a template or a destination may be taken, let go and taken again. */
  #taking = 0;
  /** The latest taking each template or destination has answered, which an earlier one does not speak over. */
  readonly #heard: Record<string, number> = {};

  get held(): Readonly<Held> {
    return this.#held;
  }

  said = $state("");
  busy = $state(false);
  /** What the destination line holds, which narrows the bands under it. */
  typed = $state("");

  /** Why one cannot be routed to, learnt by asking it. Retirement needs no asking. */
  refusing = $state<Record<string, string>>({});
  /** What was picked as it was refused, until something is picked again. */
  turnedDown = $state<string | undefined>(undefined);

  /**
   * The words this one delivery carries, where a person took them from the
   * capture's. `undefined` is the ordinary case and means the item's own, and
   * so does anything equal to what the capture says: what reaches the record is
   * `carried()`'s answer rather than this.
   */
  words = $state<string | undefined>(undefined);
  /** What the last route carried: kept for the next, they are nothing new to lose. */
  wordsSent = $state<string | undefined>(undefined);
  editing = $state(false);

  /** Which sections are open. `destination` and `tags` always are; the rest open on a press or when the flow reaches them. */
  opened = $state({ place: false, preview: false });

  constructor(item: () => Item) {
    this.#item = item;

    $effect(() => {
      if (this.implied !== undefined && this.#held.capability === undefined) {
        this.#held.capability = this.implied;
      }
    });

    /**
     * A field a destination says starts somewhere starts there. Only where a
     * template has not already filled the form: what a template saved *is* the
     * decision, and a default written into a field it deliberately left empty
     * would commit as a correction of it.
     *
     * What is held wins over what is offered, so this seeds a field once and
     * never argues with the person typing in it — including where they emptied
     * it, the field then holding `""` rather than nothing.
     */
    $effect(() => {
      if (this.#held.applied !== undefined) return;

      const wanted = presetsFrom(this.declared);
      const held = untrack(() => this.#held.args);
      const seeded = { ...wanted, ...held };
      if (Object.keys(seeded).length !== Object.keys(held).length) {
        this.#held.args = seeded;
      }
    });

    // The pool answers these, so they are asked once the destination is
    // settled and the field the line drives is known.
    $effect(() => {
      const { chosen, capability } = this.#held;
      const line = this.line;
      if (chosen === undefined || capability === undefined) return;
      if (line === undefined) return;

      let live = true;
      void (async () => {
        try {
          const answer = await client.destinations.remembered(chosen, {
            capability,
            field: line.name,
          });
          if (live) this.#held.places = answer.places;
        } catch {
          // The pool answering nothing costs the line its ghost and nothing else.
          if (live) this.#held.places = [];
        }
      })();

      return () => {
        live = false;
      };
    });

    /**
     * A route of one's own starts first or last as the last one into the same
     * note and heading went, by whichever capability. A template saved its
     * own, and a choice made here stands.
     */
    $effect(() => {
      const { chosen, applied, firstOrLastGiven } = this.#held;
      const field = this.firstOrLast;
      const path = this.#notePath;
      const heading = this.#heading;
      const capabilities = this.#takingFirstOrLast;
      if (chosen === undefined || applied !== undefined) return;
      if (firstOrLastGiven || field === undefined) return;
      if (path === "" || path.endsWith("/")) return;

      const place = { [LINE_FIELD]: path, [HEADING_FIELD]: heading };
      const preset = field.preset;
      const asked = (
        capability: string,
        asking: string,
        given: Record<string, string>,
      ) =>
        client.destinations
          .remembered(chosen, { capability, field: asking, given })
          .then(
            (answer) => answer.places,
            () => [],
          );

      let live = true;
      const asking = setTimeout(() => {
        void (async () => {
          const answers = await Promise.all(
            capabilities.flatMap((capability) => [
              asked(capability, FIRST_OR_LAST, place),
              // A record holding no `at` went where the default puts it, and
              // is found by the path it always holds.
              asked(capability, LINE_FIELD, {
                ...place,
                [FIRST_OR_LAST]: "",
              }).then((places) =>
                preset === undefined
                  ? []
                  : places.map((one) => ({ ...one, value: preset })),
              ),
            ]),
          );
          if (!live) return;
          const last = latest(answers.flat());

          const starting = last ?? field.preset;
          if (starting === this.#held.args[FIRST_OR_LAST]) return;
          const { [FIRST_OR_LAST]: _, ...rest } = this.#held.args;
          this.#held.args =
            starting === undefined
              ? rest
              : { ...rest, [FIRST_OR_LAST]: starting };
        })();
      }, SETTLE_MS);

      return () => {
        live = false;
        clearTimeout(asking);
      };
    });
  }

  get item(): Item {
    return this.#item();
  }

  /** What the capture says, which is what editing starts from and what it replaces. */
  readonly captured = $derived(client.says(this.item));
  readonly attachments = $derived(client.attachments(this.item));

  /**
   * What this delivery says, from which the name of an unnamed note is
   * derived: the rewrite where there is one, the capture's own words otherwise.
   */
  readonly spoken = $derived<Said>({
    content: this.carried().content ?? this.item.payload.content,
    item: this.item.id,
  });

  /**
   * What this item could be done with. A capability that carries the
   * attachments alone is left out where the item has none: there is nothing for
   * it to carry, so offering it would offer a delivery bound to be rejected —
   * and a kind whose other capability is its only one then settles that one
   * again, asking nothing. One already taken stays, a template having taken it.
   */
  readonly capabilities = $derived<readonly Capability[]>(
    (this.#held.described?.kind === "described"
      ? this.#held.described.capabilities
      : []
    ).filter(
      (one) =>
        !carriesAssets(one) ||
        this.attachments.length > 0 ||
        one.name === this.#held.capability,
    ),
  );

  /** What an argument left unset falls back to, where the kind says it inherits one. */
  readonly inherited = $derived(
    this.#destinations.current.find((one) => one.id === this.#held.chosen)
      ?.settings ?? {},
  );

  readonly chosenCapability = $derived(
    this.capabilities.find((one) => one.name === this.#held.capability),
  );

  /** The capability that carries the attachments and nothing else, where the destination has one. */
  readonly carrier = $derived(this.capabilities.find(carriesAssets));
  readonly assetsOnly = $derived(
    this.chosenCapability !== undefined && carriesAssets(this.chosenCapability),
  );

  /**
   * The words the head draws: a rewrite is set aside while only the
   * attachments go, and comes back with `everything`.
   */
  readonly shownWords = $derived(
    this.assetsOnly ? this.captured : (this.words ?? this.captured),
  );
  readonly declared = $derived(
    fieldsOf(this.chosenCapability?.argumentsSchema),
  );
  readonly reading = $derived(readingOf(this.chosenCapability));

  /**
   * Only the fields that mean something given the others: a switch about the
   * tags is not drawn while no tags go, and whatever it held is not sent.
   */
  readonly fields = $derived.by(() => {
    const effective = effectiveOf(
      this.declared,
      this.#held.args,
      this.inherited,
    );
    return this.declared.filter((one) => offered(one, effective));
  });

  /**
   * Where the line is what draws the place, *what will happen* is not a step:
   * it is read off the line, and the line is what changes it. A destination
   * whose line field is no path is asked, where it has more than one to be
   * asked about.
   */
  readonly settles = $derived(
    this.capabilities.some(
      (one) =>
        one.name === CREATE_OR_APPEND &&
        fieldsOf(one.argumentsSchema).some(
          (field) => field.name === LINE_FIELD && field.path !== undefined,
        ),
    ),
  );

  /**
   * What the surface settles when nothing else has: the line's own capability
   * where the line is drawn, and the only one there is otherwise. A kind that
   * can do one thing is not offering a choice, so it is not asked to be made.
   *
   * **Only when nothing else has.** A template carries a capability, and it is
   * applied in the same step the description lands in — so this runs after it
   * and must not overwrite it.
   */
  readonly implied = $derived(
    this.settles
      ? CREATE_OR_APPEND
      : this.capabilities.length === 1
        ? this.capabilities[0]?.name
        : undefined,
  );

  /**
   * Only beside a capability the surface settles, which is what `everything`
   * gives back; a kind that settles nothing offers the carrier under `do`.
   */
  readonly offersOutput = $derived(
    this.carrier !== undefined &&
      this.implied !== undefined &&
      this.implied !== this.carrier.name &&
      (this.attachments.length > 0 || this.assetsOnly),
  );

  /** Nothing to pick among is nothing to draw: the line and the fields are the whole decision. */
  readonly chooses = $derived(
    this.capabilities.length > 1 && this.implied === undefined,
  );

  /** What a taken template asks for each time, by field. */
  readonly asking = $derived(this.#held.applied?.asked ?? {});
  /** The fields it asks for, drawn open while the rest of what it resolved to is read-only. */
  readonly askedFields = $derived(
    this.fields.filter((one) => one.name in this.asking),
  );
  /** Every asked field holds a value, given or the default it resolved with. */
  readonly askedSettled = $derived(
    this.askedFields.every(
      (one) => (this.#held.args[one.name] ?? "").trim() !== "",
    ),
  );

  /** A choice of a few that shapes what is written, rather than where. */
  isHow(one: Field): boolean {
    return (
      !isFirstOrLast(one) &&
      one.options !== undefined &&
      !one.listable &&
      one.path === undefined &&
      !OWN_ARGUMENTS.includes(one.name) &&
      !(one.name in this.asking)
    );
  }

  readonly howFields = $derived(
    this.#held.placing ? this.fields.filter((one) => this.isHow(one)) : [],
  );
  readonly hasHow = $derived(
    this.#held.placing &&
      (this.offersOutput || this.chooses || this.howFields.length > 0),
  );

  readonly howChoices = $derived(
    (this.offersOutput ? 1 : 0) +
      (this.chooses ? 1 : 0) +
      this.howFields.length,
  );

  /** A choice drawn as a row or rows holds a value: one given, or what it comes out as. */
  #holds(field: Field | undefined): boolean {
    return (
      field !== undefined &&
      ((this.#held.args[field.name] ?? "") !== "" ||
        impliedOf(field, this.inherited) !== undefined)
    );
  }

  /** The how step's one choice holds a value. */
  readonly howHolds = $derived(
    this.offersOutput ||
      (this.chooses
        ? this.#held.capability !== undefined
        : this.#holds(this.howFields[0])),
  );

  /** A template's place stands until it is changed for one route. */
  readonly templated = $derived(
    this.#held.applied !== undefined && !this.#held.placing,
  );

  readonly ready = $derived(
    this.#held.chosen !== undefined &&
      this.#held.capability !== undefined &&
      (this.askedSettled || !this.templated),
  );

  readonly line = $derived(this.fields.find((one) => one.name === LINE_FIELD));

  /** Whether the typed line draws the place, which needs the destination to hold folders. */
  readonly lined = $derived(
    this.#held.chosen !== undefined && this.settles && this.line !== undefined,
  );

  /**
   * A field beside the line goes only where the surface **knows** a new note is
   * being made — the heading an append would use being nothing to a note that
   * does not exist yet. An absent forecast is not knowing, and not knowing keeps
   * the field.
   *
   * Notemap's own arguments are not among them. A folder mode is a template's
   * promise about a place it files again and again; a decision made here is
   * made with the item in front of you, and the line already draws which folders
   * are not there yet. What a taken template resolved to still goes as it
   * resolved — this leaves it out of the form, not out of the request.
   */
  readonly #beside = $derived(
    this.#held.forecast === "create"
      ? []
      : this.fields.filter(
          (one) => one.name !== LINE_FIELD && !OWN_ARGUMENTS.includes(one.name),
        ),
  );

  /** Notemap's own folder mode, asked only where the place is a new note in a folder. */
  readonly folderMode = $derived(
    this.lined &&
      this.#held.forecast === "create" &&
      placeOf(this.#held.args[LINE_FIELD] ?? "").directory !== ""
      ? this.fields.find((one) => OWN_ARGUMENTS.includes(one.name))
      : undefined,
  );

  /** The folder it goes into, or nothing at the top. */
  readonly folder = $derived(
    folderIn(this.chosenCapability?.argumentsSchema, this.#held.args),
  );

  /** A template whose own setting is that the folder must be there, which makes none. */
  readonly #templateRequires = $derived(
    this.templated &&
      (this.#held.resolved?.arguments[FOLDER_MODE] ?? MAKES_FOLDER) !==
        MAKES_FOLDER,
  );

  /** Notemap's own folder mode, where the route would make the folder it goes into were it not there. */
  readonly #mayMake = $derived(
    !this.#templateRequires &&
      this.#held.forecast !== "append" &&
      this.folder !== ""
      ? this.fields.find((one) => OWN_ARGUMENTS.includes(one.name))
      : undefined,
  );

  /** That mode, where the folder is known not to be there. */
  readonly folderMade = $derived(
    this.#held.makes === true ? this.#mayMake : undefined,
  );

  /** Nobody has looked whether the folder it may make is there. */
  readonly folderUnseen = $derived(
    this.#held.makes === undefined && this.#mayMake !== undefined,
  );

  /** What to do about the folder it goes into was said of that one, and not of another. */
  readonly folderAnswered = $derived(this.#held.folderAnswered === this.folder);

  /** What the place step asks beside the line, or every field where there is no line. */
  readonly placeFields = $derived(
    (this.lined ? this.#beside : this.fields).filter(
      (one) =>
        !this.isHow(one) &&
        !OWN_ARGUMENTS.includes(one.name) &&
        !isFirstOrLast(one),
    ),
  );

  /** Apart from the rest of the arguments, so choosing first or last is not a new note and heading. */
  readonly #notePath = $derived(this.#held.args[LINE_FIELD] ?? "");
  readonly #heading = $derived(this.#held.args[HEADING_FIELD] ?? "");

  /** First or last, drawn beside the heading, and only where the heading is asked. */
  readonly firstOrLast = $derived(
    this.placeFields.some((one) => one.name === HEADING_FIELD)
      ? this.fields.find(isFirstOrLast)
      : undefined,
  );

  /** Every capability here that files first or last, since one note and heading is one place to all of them. */
  readonly #takingFirstOrLast = $derived(
    this.capabilities
      .filter((one) => fieldsOf(one.argumentsSchema).some(isFirstOrLast))
      .map((one) => one.name),
  );

  /**
   * The place step holds one choice, drawn as rows to pick from: no line, no
   * browser and no field to type in.
   */
  readonly placePicked = $derived(
    !this.lined &&
      this.placeFields.length === 1 &&
      this.placeFields[0]?.options !== undefined &&
      !this.placeFields[0].listable,
  );

  /** The place step's one field holds a value. */
  readonly placeHolds = $derived(this.#holds(this.placeFields[0]));

  /** Whether every argument the capability requires has a value: what a preview waits for. */
  readonly settledArguments = $derived(
    this.fields
      .filter((one) => one.required)
      .every((one) => (this.#held.args[one.name] ?? "").trim() !== ""),
  );

  /**
   * The full path the preview's head names: the destination and, from the
   * line where it draws one, the directory and the name a blank leaf would
   * get — the same code the line forecasts with. A kind with no line reads its
   * place the way a record does, off whatever the destination called its
   * arguments.
   */
  readonly previewPlace = $derived.by(() => {
    if (this.#held.chosen === undefined) return undefined;

    const path = this.lined
      ? this.placeFor(this.#held.args[LINE_FIELD] ?? "")
      : placeNamed(
          valuesFrom(this.fields, this.#held.args),
          undefined,
          this.reading,
        );

    return path === undefined
      ? undefined
      : `${nameOf(this.#held.chosen)} / ${path}`;
  });

  /** A string, so that two keys of one decision compare equal. */
  readonly key = $derived(
    JSON.stringify({
      chosen: this.#held.chosen,
      capability: this.#held.capability,
      args: this.#held.args,
      words: this.words,
    }),
  );

  /** Read once on arrival: a count that re-dated itself as you typed would be noise. */
  readonly #now = Date.now();

  /** What the chosen destination has been routed to before, said beside its name. */
  readonly usedBefore = $derived.by(() => {
    if (this.#held.places.length === 0) return undefined;
    const routed = this.#held.places.reduce(
      (sum, place) => sum + place.uses,
      0,
    );
    const last = this.#held.places
      .map((place) => place.lastAt)
      .sort()
      .at(-1);
    return {
      lead: `${String(routed)} routed`,
      rest: last === undefined ? undefined : `last ${whenOf(last, this.#now)}`,
    };
  });

  /**
   * Whether something has been chosen or written since the surface opened or
   * last routed. The item's tags are not part of it: a tag is applied to the
   * pool when taken.
   */
  readonly entered = $derived(
    this.#held.chosen !== undefined ||
      this.#held.applied !== undefined ||
      (this.words !== undefined &&
        this.words !== this.captured &&
        this.words !== this.wordsSent),
  );

  placeFor(value: string): string {
    const { directory } = placeOf(value);
    const filename = leafOf(value, this.spoken);
    return directory === "" ? filename : `${directory}/${filename}`;
  }

  /** A field given a value, the rest of the arguments kept. */
  give(field: string, value: string): void {
    this.#held.args = { ...this.#held.args, [field]: value };
    if (field === FIRST_OR_LAST) this.#held.firstOrLastGiven = true;
    if (field === FOLDER_MODE) this.#held.folderAnswered = this.folder;
  }

  /**
   * Takes the carrier, or gives back what was held before it, in the folder as
   * it now stands and keeping the folder mode, and opens the place it changed.
   * A template's capability comes back as itself, not as the settled one.
   */
  output(attachmentsOnly: boolean): void {
    const { carrier, implied } = this;
    const { capability } = this.#held;
    if (carrier === undefined || implied === undefined) return;
    if (capability === undefined || attachmentsOnly === this.assetsOnly) return;
    this.#held.placing = true;
    this.opened.place = true;
    const { forecast } = this.#held;
    this.#held.forecast = undefined;

    const folder = folderIn(
      this.chosenCapability?.argumentsSchema,
      this.#held.args,
    );
    const mode = this.#held.args[FOLDER_MODE];
    const carried = (
      schema: Record<string, unknown> | undefined,
      held: Readonly<Record<string, string>>,
    ) => {
      const placed =
        folderIn(schema, held) === folder
          ? held
          : withFolder(schema, held, folder);
      const takesMode = fieldsOf(schema).some(
        (one) => one.name === FOLDER_MODE,
      );
      return mode === undefined || !takesMode
        ? placed
        : { ...placed, [FOLDER_MODE]: mode };
    };

    if (attachmentsOnly) {
      this.#held.before = { capability, args: this.#held.args, forecast };
      this.#held.capability = carrier.name;
      this.#held.args = carried(carrier.argumentsSchema, {});
      return;
    }

    const back = this.#held.before ?? {
      capability: implied,
      args: {},
      forecast: undefined,
    };
    this.#held.before = undefined;
    this.#held.capability = back.capability;
    this.#held.args = carried(
      this.capabilities.find((one) => one.name === back.capability)
        ?.argumentsSchema,
      back.args,
    );
    // What was seen of the note holds while it is the same one.
    if (this.#held.args[LINE_FIELD] === back.args[LINE_FIELD]) {
      this.#held.forecast = back.forecast;
    }
  }

  /**
   * A template taken, what it resolves to still to come. Gives back the
   * taking, which what answers it names.
   */
  take(one: RoutingTemplate): number {
    this.restore({ ...NOTHING, applied: one });
    return this.#taking;
  }

  /**
   * What a taken template resolved to, which settles on its destination. Says
   * whether it did: one that arrives after its taking was let go is dropped.
   */
  resolve(taking: number, answer: ResolvedRoutingTemplate): boolean {
    if (taking !== this.#taking) return false;
    if (this.#held.applied !== undefined) {
      this.#answered(this.#held.applied.id, taking);
    }
    this.#held.resolved = answer;
    this.#settleOn(answer.destination);
    return true;
  }

  /**
   * A destination taken, its description still to come. Gives back the taking,
   * which what answers it names.
   */
  settle(id: string): number {
    this.#taking += 1;
    this.#settleOn(id);
    return this.#taking;
  }

  #settleOn(id: string): void {
    this.turnedDown = undefined;
    this.#held.chosen = id;
    this.#held.described = undefined;
    this.#held.capability = undefined;
    this.#held.args = {};
    this.#held.firstOrLastGiven = false;
    this.said = "";
    this.#held.places = [];
    this.foresee(undefined, false);
    this.#held.folderAnswered = undefined;
    this.opened.place = true;
    this.#held.placing = true;
  }

  /**
   * The destination's description, and with it what a template resolved to
   * there, folded: applied in the one step, since a kind with one capability
   * has it picked the moment the description lands. One for a destination no
   * longer held picks nothing, though what it refused before no longer stands.
   */
  describe(
    destination: string,
    report: DestinationDescription,
    taking: number,
  ): void {
    this.#answered(destination, taking);
    if (taking !== this.#taking || this.#held.chosen !== destination) return;
    this.#held.described = report;

    const { resolved } = this.#held;
    if (resolved?.destination === destination) {
      this.#held.capability = resolved.capability;
      this.#held.args = Object.fromEntries(
        Object.entries(resolved.arguments).map(([key, value]) => [
          key,
          typeof value === "string" ? value : String(value),
        ]),
      );
      this.#held.placing = false;
      // A place it asks for is a person's to have got right, and one it fixed is not.
      this.#held.makes = this.askedFields.some(
        (one) => one.path === true || one.path === "folders",
      )
        ? undefined
        : false;
    }
  }

  /**
   * Why a template or a destination cannot be routed to, said beside it. Where
   * it answers the taking held, that is let go: the destination, and a template
   * it was taken by.
   */
  refuse(id: string, why: string, taking: number): void {
    if (this.#hears(id, taking)) {
      this.refusing = { ...this.refusing, [id]: why };
    }
    if (taking !== this.#taking) return;
    this.turnedDown = this.#held.applied?.id ?? this.#held.chosen;
    this.#held.chosen = undefined;
    this.#held.applied = undefined;
    this.#held.resolved = undefined;
  }

  /** Whether nothing later has been heard from it, which is then what was. */
  #hears(id: string, taking: number): boolean {
    if (taking < (this.#heard[id] ?? 0)) return false;
    this.#heard[id] = taking;
    return true;
  }

  /** It answered, so what it refused before no longer stands. */
  #answered(id: string, taking: number): void {
    if (!this.#hears(id, taking)) return;
    const { [id]: _, ...rest } = this.refusing;
    this.refusing = rest;
  }

  /** What it does there, picked. Says which fields are to be answered anew. */
  act(capability: string): readonly string[] {
    this.#held.capability = capability;
    this.#held.args = {};
    this.#held.firstOrLastGiven = false;
    this.foresee(undefined, false);
    this.#held.folderAnswered = undefined;
    return this.declared.map((one) => one.name);
  }

  /** A place a template fixed, opened to be changed for this one route. */
  unpin(): void {
    this.#held.placing = true;
    this.opened.place = true;
  }

  /** What committing the line now would do, as the line forecasts it. */
  foresee(word: "create" | "append" | undefined, makes?: boolean): void {
    this.#held.forecast = word;
    this.#held.makes = makes;
  }

  /** The folder it goes into was looked for, and is there or is not. */
  found(there: boolean): void {
    this.#held.makes = !there;
  }

  /**
   * A field answered, and what was said of its last value dropped: a heading is
   * one of a note. What a template fixed stands. Says which fields that were.
   */
  answer(field: string, value: string): readonly string[] {
    const gone =
      this.#held.args[field] === value
        ? []
        : this.declared
            .filter((one) => one.given?.includes(field) === true)
            .filter((one) => !this.templated || one.name in this.asking)
            .map((one) => one.name);
    this.#held.args = Object.fromEntries(
      Object.entries(this.#held.args).filter(([name]) => !gone.includes(name)),
    );
    this.give(field, value);
    this.#forgetFolder();
    return gone;
  }

  /** What was said of a folder is not said of the next one, which starts on the default. */
  #forgetFolder(): void {
    if (this.#held.folderAnswered === undefined || this.folderAnswered) return;
    const { [FOLDER_MODE]: _said, ...rest } = this.#held.args;
    const mode = this.declared.filter((one) => one.name === FOLDER_MODE);
    this.#held.args = { ...rest, ...presetsFrom(mode) };
    this.#held.folderAnswered = undefined;
  }

  /** The decision as it stands, for `restore` to give back. */
  hold(): Held {
    return $state.snapshot(this.#held);
  }

  restore(held: Readonly<Held>): void {
    this.#taking += 1;
    this.#held = { ...held };
    this.turnedDown = undefined;
    this.said = "";
  }

  /** Nothing chosen, nothing applied: the decision as the surface opened it. */
  release(): void {
    this.restore(NOTHING);
  }

  /**
   * An untouched decision commits as the template, so the record names it and
   * an `establish` template learns that its folder is there. Corrected, it is a
   * decision of the person's own and goes as one — the template was where it
   * started, not what it stayed.
   */
  request() {
    const wanted = valuesFrom(this.fields, this.#held.args);
    const { applied, resolved } = this.#held;
    const untouched =
      applied !== undefined &&
      resolved !== undefined &&
      this.askedSettled &&
      this.#held.capability === resolved.capability &&
      sameArguments(
        this.#fixedOf(wanted),
        this.#fixedOf(this.#offeredOf(resolved.arguments)),
      );

    if (untouched) {
      const given = Object.fromEntries(
        Object.entries(wanted).filter(
          (entry): entry is [string, string] =>
            entry[0] in this.asking && typeof entry[1] === "string",
        ),
      );
      return {
        template: applied.id,
        ...(Object.keys(given).length === 0 ? {} : { arguments: given }),
        ...this.carried(),
      };
    }

    return {
      destination: this.#held.chosen as string,
      capability: this.#held.capability as string,
      arguments: wanted,
      ...this.carried(),
    };
  }

  /**
   * The arguments without what the template asks, which are the only ones taking
   * it may change. A folder said to be made is what the template says by silence.
   */
  #fixedOf(values: Readonly<Record<string, unknown>>): Record<string, unknown> {
    return Object.fromEntries(
      Object.entries(values).filter(
        ([name, value]) =>
          !(name in this.asking) &&
          !(name === FOLDER_MODE && value === MAKES_FOLDER),
      ),
    );
  }

  /**
   * A template may hold a value for a field the form is not offering — the
   * destination's settings moved since it was saved, or it was written over
   * the wire. The form sends nothing for it, so comparing against the whole
   * would call every such template touched and commit it as the person's own.
   */
  #offeredOf(held: Readonly<Record<string, unknown>>): Record<string, unknown> {
    const names = this.fields.map((one) => one.name);
    return Object.fromEntries(
      Object.entries(held).filter(([name]) => names.includes(name)),
    );
  }

  /**
   * What this delivery says, where it is not what the item says. Words nobody
   * changed carry nothing: the presence of `content` on the record is the fact
   * that a person rewrote it, so opening the field and typing nothing must not
   * leave a record claiming a rewrite that never happened. Only the payload's
   * content is replaced, so the assets stay the capture's.
   */
  carried(): { content?: Record<string, unknown> } {
    return this.assetsOnly ||
      this.words === undefined ||
      this.words === this.captured
      ? {}
      : { content: saidAs(this.#item().payload, this.words).content };
  }

  /**
   * Opens the capture's words for typing. They are this delivery's alone: the
   * item is never changed, and wanting the fix everywhere is wanting `edit` on
   * the row. Says whether it opened.
   */
  edit(): boolean {
    if (this.assetsOnly) return false;
    this.words ??= this.captured;
    this.editing = true;
    return true;
  }

  done(): void {
    this.editing = false;
  }

  /** The way back: this delivery carries the capture's words after all. */
  keep(): void {
    this.words = undefined;
    this.editing = false;
  }
}

/** The value the most recent of these records held. */
function latest(places: readonly RememberedPlace[]): string | undefined {
  return places.reduce<RememberedPlace | undefined>(
    (found, one) =>
      found === undefined || one.lastAt > found.lastAt ? one : found,
    undefined,
  )?.value;
}
