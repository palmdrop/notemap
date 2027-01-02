import { impliedOf, labelOf, type Field } from "$lib/destinations/schema-form";
import { nameFor } from "$lib/destinations/names.svelte";
import { nameOf } from "$lib/destinations/destinations";
import { OWN_ARGUMENTS } from "$lib/templates/arguments";
import {
  actionOf,
  FIRST_OR_LAST,
  labelFor,
  lineFor,
  wordFor,
} from "$lib/routing/vocabulary";

import { HEADING_FIELD, LINE_FIELD, type Decision } from "../decision.svelte";
import { WHERE, type Stop } from "./walk.svelte";

/** One of a few a choice holds out. */
export type Pick = {
  readonly value: string;
  readonly word: string;
  readonly line?: string | undefined;
};

/** How a question is answered: what is drawn under it once it is open. */
type Asks =
  | { readonly by: "where" }
  | {
      readonly by: "place";
      readonly field: Field;
      /** Asked by a template, which a place left unnamed does not answer. */
      readonly named: boolean;
    }
  | { readonly by: "listed"; readonly field: Field }
  | { readonly by: "text"; readonly field: Field }
  | {
      readonly by: "choice";
      readonly picks: readonly Pick[];
      readonly held: string | undefined;
      /**
       * `said` where a person moved to it, rather than leaving it as it stood.
       * Says which questions it leaves to be asked again.
       */
      readonly pick: (value: string, said: boolean) => readonly string[];
    }
  /** A template set it: opening it is changing it for this route. */
  | { readonly by: "template"; readonly field: Field };

export type Question = Stop & {
  readonly label: string;
  /** Said in its line while that is empty, or in place of one. */
  readonly hint: string;
  /** What it answers, for its locked line. */
  readonly value?: string | undefined;
  /** What it comes to where nobody answered it. */
  readonly unset: string;
  /** What leaving it empty is called, where it may be. */
  readonly none?: string | undefined;
  readonly how: Asks;
};

const NOT_ANSWERED = "not answered";
const OUTPUT = "output";
const ACTION = "action";
const FIXED = "fixed";

/** The questions a decision asks as it stands, in the order they are asked. */
export class Questions {
  readonly #decision: Decision;

  constructor(decision: Decision) {
    this.#decision = decision;
  }

  /** Every question after the first is known: what was picked has been described. */
  readonly known = $derived.by(() => {
    const { chosen, applied, described, capability } = this.#decision.held;
    if (chosen === undefined) return applied === undefined;
    return (
      described !== undefined &&
      (capability !== undefined || this.#decision.implied === undefined)
    );
  });

  readonly all = $derived.by((): readonly Question[] => {
    const decision = this.#decision;
    const where = this.#where();
    if (!this.known || decision.held.chosen === undefined) return [where];
    if (decision.templated) {
      return [
        where,
        ...this.#fixed(),
        ...decision.askedFields.map((one) => this.#field(one, true)),
        ...this.#newFolder(),
      ];
    }
    // One that comes of another's answer waits for it.
    const beside = decision.placeFields.filter(
      (one) =>
        one.given?.some((name) => decision.held.args[name] === undefined) !==
        true,
    );
    const to = [
      where,
      ...(decision.chooses ? [this.#action()] : []),
      ...(decision.lined && decision.line !== undefined
        ? [this.#field(decision.line)]
        : []),
      ...beside.map((one) => this.#field(one)),
      ...(decision.firstOrLast === undefined ||
      !beside.some((one) => one.name === HEADING_FIELD)
        ? []
        : [this.#lands(decision.firstOrLast)]),
    ];
    // How it is written is asked once where it goes is known.
    if (to.some((one) => one.wanting === true)) return to;
    return [
      ...to,
      ...this.#newFolder(),
      ...decision.howFields.map((one) => this.#choice(one)),
      ...(decision.offersOutput ? [this.#output()] : []),
    ];
  });

  /** The first one Route waits for. */
  readonly missing = $derived(this.all.find((one) => one.wanting === true));

  /** Nothing is left to answer, and Route can be taken. */
  readonly settled = $derived.by(
    () => this.known && this.missing === undefined && this.#decision.ready,
  );

  /** Every question asked is answered, and still it cannot be: no question says why. */
  readonly stuck = $derived.by(
    () => this.known && this.missing === undefined && !this.#decision.ready,
  );

  /** The one it goes to, or will once its template is resolved. */
  get destination(): string {
    const { chosen, applied } = this.#decision.held;
    const id = chosen ?? applied?.destination;
    return id === undefined ? "" : nameOf(id);
  }

  #where(): Question {
    const { chosen, applied } = this.#decision.held;
    return {
      id: WHERE,
      asks: "line",
      label: "where",
      hint: "Find a template or a destination",
      value:
        applied?.name ?? (chosen === undefined ? undefined : nameOf(chosen)),
      unset: NOT_ANSWERED,
      wanting: chosen === undefined && applied === undefined,
      how: { by: "where" },
    };
  }

  /** Where a template files, where it does not ask. */
  #fixed(): readonly Question[] {
    const decision = this.#decision;
    const field = decision.fields.find(
      (one) =>
        !(one.name in decision.asking) &&
        !OWN_ARGUMENTS.includes(one.name) &&
        (one.path !== undefined || one.listable) &&
        (decision.held.args[one.name] ?? "") !== "",
    );
    if (field === undefined) return [];
    return [
      {
        id: FIXED,
        label: labelFor(field),
        hint: "",
        value: this.#said(field),
        unset: "",
        how: { by: "template", field },
      },
    ];
  }

  #action(): Question {
    const decision = this.#decision;
    const held = decision.held.capability;
    return {
      id: ACTION,
      asks: "choice",
      label: ACTION,
      hint: "What does it do there?",
      value: held === undefined ? undefined : actionOf(held),
      unset: NOT_ANSWERED,
      wanting: held === undefined,
      how: {
        by: "choice",
        held,
        picks: decision.capabilities.map((one) => ({
          value: one.name,
          word: actionOf(one.name),
        })),
        pick: (one) => (one === held ? [] : decision.act(one)),
      },
    };
  }

  #output(): Question {
    const decision = this.#decision;
    const picks = [
      { value: "everything", word: "Everything" },
      { value: "assets", word: "Attachments only" },
    ];
    const held = picks[decision.assetsOnly ? 1 : 0]!;
    return {
      id: OUTPUT,
      asks: "choice",
      label: OUTPUT,
      hint: "What goes along?",
      value: held.word,
      unset: held.word,
      passed: true,
      how: {
        by: "choice",
        held: held.value,
        picks,
        pick: (one) => {
          decision.output(one === "assets");
          return [];
        },
      },
    };
  }

  /** Route waits for it, whatever its default: a mistyped folder is caught before it is made. */
  #newFolder(): readonly Question[] {
    const { folderMade, folderAnswered } = this.#decision;
    if (folderMade === undefined) return [];
    const asked = this.#choice(folderMade, "new folder", undefined, true);
    return [
      folderAnswered ? asked : { ...asked, value: undefined, wanting: true },
    ];
  }

  #lands(field: Field): Question {
    const said = (one: string) => (one === "first" ? "First" : "Last");
    const asked = this.#choice(field, "lands", said);
    return {
      ...asked,
      hint:
        (this.#decision.held.args[HEADING_FIELD] ?? "") === ""
          ? "First or last in the note?"
          : "First or last under it?",
    };
  }

  #choice(
    field: Field,
    label = labelFor(field),
    said = (one: string) => wordFor(field.name, labelOf(field, one)),
    /** Whatever it comes to by itself: a default is offered, and answers nothing until taken. */
    asked = false,
  ): Question {
    const decision = this.#decision;
    const given = decision.held.args[field.name] ?? "";
    const implied = impliedOf(field, decision.inherited);
    const held = given === "" ? implied : given;
    const answered = asked ? given !== "" : held !== undefined;
    return {
      id: field.name,
      asks: "choice",
      label,
      hint: OWN_ARGUMENTS.includes(field.name)
        ? "If the folder is not there"
        : `Which ${label}?`,
      value: answered && held !== undefined ? said(held) : undefined,
      unset: NOT_ANSWERED,
      wanting: !answered && (asked || field.required),
      passed: answered && !asked,
      how: {
        by: "choice",
        held,
        picks: (field.options ?? []).map((one) => ({
          value: one,
          word: said(one),
          line: lineFor(field.name, one),
        })),
        // What a field left alone comes to stays the destination's to say, and
        // first or last what the note last took, which may still be on its way.
        pick: (one, picked) => {
          const untouched =
            field.name === FIRST_OR_LAST
              ? one === held && !picked
              : given === "" && one === implied;
          if (asked || !untouched) decision.give(field.name, one);
          return [];
        },
      },
    };
  }

  /** An argument typed or picked from what the destination lists, or a choice where it is one. */
  #field(field: Field, asked = false): Question {
    const decision = this.#decision;
    const label = decision.asking[field.name]?.label ?? labelFor(field);
    if (field.options !== undefined && !field.listable) {
      return this.#choice(field, label, undefined, asked);
    }

    const place =
      field.listable && (field.path === true || field.path === "folders");
    const held = decision.held.args[field.name];
    const blank = (held ?? "").trim() === "";
    const optional = !asked && !field.required;
    const none = optional && !place ? noneOf(field, label) : undefined;
    const answered = place && !asked ? held !== undefined : !blank;
    return {
      id: field.name,
      asks: "line",
      label,
      hint: this.#hintFor(field, label, optional),
      begins: place || !field.listable ? (held ?? "") : "",
      value: answered
        ? this.#said(field)
        : held === undefined
          ? undefined
          : none,
      unset:
        none ??
        (place && optional && field.path !== true ? this.#top() : NOT_ANSWERED),
      none,
      wanting:
        !answered &&
        (asked || field.required || (place && field.path === true)),
      how: place
        ? { by: "place", field, named: asked }
        : { by: field.listable ? "listed" : "text", field },
    };
  }

  #hintFor(field: Field, label: string, optional: boolean): string {
    if (field.name === LINE_FIELD || field.path !== undefined) {
      return field.path === "leaf"
        ? "Name the note"
        : `Find a place in ${this.destination}`;
    }
    if (field.name === HEADING_FIELD && optional) {
      return "Under a heading, or the whole note";
    }
    return field.placeholder ?? `Which ${label}?`;
  }

  #top(): string {
    return `the top of ${this.destination}`;
  }

  /** What a field holds, as a person reads it. */
  #said(field: Field): string {
    const decision = this.#decision;
    const { args, chosen, capability } = decision.held;
    const held = args[field.name] ?? "";
    if (field.path === true && decision.lined) return decision.placeFor(held);
    if (held === "") return this.#top();
    if (chosen === undefined || capability === undefined) return held;
    const named = nameFor({
      destination: chosen,
      capability,
      field: field.name,
      value: held,
    });
    return field.path === undefined && field.name !== HEADING_FIELD
      ? (named ?? held)
      : held;
  }
}

function noneOf(field: Field, label: string): string {
  if (field.name === HEADING_FIELD) return "the whole note";
  if (field.path === "leaf") return "a name from its words";
  return `no ${label}`;
}
