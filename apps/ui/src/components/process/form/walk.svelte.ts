import type { IconName } from "$components/primitives/icon/Icon.svelte";

/** One row an open question holds out. */
export type Option = {
  /** Which one it is, while the rows it stands among change. */
  readonly key: string;
  readonly label: string;
  /** `#` for a heading, which has no icon of its own. */
  readonly icon?: IconName | "#";
  readonly said?: string;
  /** The heading it stands under, where the rows are of several sorts. */
  readonly group?: string;
  /** What the question already holds. */
  readonly on?: boolean;
  /** Why it cannot be taken, for one that is drawn and passed over. */
  readonly refusal?: string;
  /** Refused, and taken all the same: taking it asks again. */
  readonly again?: boolean;
  /** Goes further in rather than answering. */
  readonly into?: () => void;
  readonly take?: () => void;
};

function takeable(row: Option): boolean {
  return row.refusal === undefined || row.again === true;
}

/** What an open question draws under its line, and what its keys reach there. */
export type Offer = {
  readonly rows: readonly Option[];
  /** Whom the rows are awaited from. */
  readonly asking?: string | undefined;
  /** Why there are none to pick from, with what a hover says of it. */
  readonly refusal?:
    | {
        readonly lead: string;
        readonly rest?: string | undefined;
        readonly why?: string | undefined;
      }
    | undefined;
  /** The destination held more than it answered. */
  readonly truncated?: boolean | undefined;
  /** The greyed end of a line begun as one was before, which `→` takes. */
  readonly ghost?: string | undefined;
  /** One level up, where the rows are of one inside another. Whether there was one. */
  readonly up?: () => boolean;
};

/** Somewhere a walk stops: a question, or what stands under them. */
export type Stop = {
  readonly id: string;
  /** A line typed in, or a few options picked among. Absent on what holds neither. */
  readonly asks?: "line" | "choice";
  /** What its line holds as it opens. */
  readonly begins?: string;
  /** Route waits for it, and it holds no answer. */
  readonly wanting?: boolean;
  /** Stands answered without being asked, so the way down goes past it. */
  readonly passed?: boolean;
};

/** The last stop, which is where answering ends. */
export const SEND = "send";
/** The first question. */
export const WHERE = "where";

/** Where a person stands in a form, for one that is drawn again elsewhere. */
export type Stood = {
  readonly at: string;
  readonly met: readonly string[];
};

/**
 * Where a person stands in a form of questions asked from the top down, and
 * what each key does from there. An open question has the caret in its line,
 * `typing`, or the keys on its rows. One is opened as it is reached on the way
 * down, once, unless it is `passed`, and after that where a person goes to it.
 */
export class Walk {
  readonly #stops: () => readonly Stop[];

  at = $state(WHERE);
  open = $state(false);
  typing = $state(false);
  typed = $state("");
  /** The row stood on, held by what it is: rows that arrive do not move it. */
  mark = $state<string | undefined>(undefined);
  /** An answer was given whose questions after it are not all known yet. */
  going = $state(false);
  offer = $state.raw<Offer | undefined>(undefined);
  /** Counts what a person did here, so a stop gone to again takes the focus again. */
  steps = $state(0);

  /** What the line held as the rows drawn now were offered. */
  #offeredFor = "";
  /** The line was typed in, or a row walked to or pressed, since it opened. */
  #touched = $state(false);
  #met = $state.raw<readonly string[]>([]);

  constructor(stops: () => readonly Stop[]) {
    this.#stops = stops;
  }

  readonly stop = $derived.by(() =>
    this.#stops().find((one) => one.id === this.at),
  );
  readonly choosing = $derived(this.open && this.stop?.asks === "choice");
  readonly rows = $derived.by(() =>
    this.open ? (this.offer?.rows ?? []) : [],
  );
  readonly #takeable = $derived(this.rows.filter(takeable));

  /**
   * The row `⏎` takes: the one stood on, else what the question holds, else the
   * first, one that was refused after the rest.
   */
  readonly marked = $derived(
    this.#takeable.find((row) => row.key === this.mark) ??
      this.#takeable.find((row) => row.on === true) ??
      this.#takeable.find((row) => row.refusal === undefined) ??
      this.#takeable[0],
  );

  /**
   * Rows for what is open. In a list the row stood on stays the one, though
   * others arrive above it; a choice stands on its default until walked.
   */
  offered(offer: Offer): void {
    const same = this.stop?.asks === "line" && this.typed === this.#offeredFor;
    // Until a person moves, what the question holds is stood on once it is there.
    const holds =
      !this.#touched &&
      offer.rows.some((row) => row.on === true && takeable(row));
    if (same && this.marked !== undefined) {
      this.mark = holds ? undefined : this.marked.key;
    }
    this.#offeredFor = this.typed;
    this.offer = offer;
  }

  /** Whether what is taken now was picked, and not only left as it stood. */
  get touched(): boolean {
    return this.#touched;
  }

  hold(): Stood {
    return { at: this.at, met: this.#met };
  }

  /** Into a form that already holds a decision: on what it is missing, else at its end. */
  resume(stood?: Stood): void {
    const stops = this.#stops();
    this.#met = stood?.met ?? stops.map((one) => one.id);
    const wanting = stops.find((one) => one.wanting === true);
    if (wanting !== undefined) this.goTo(wanting.id);
    else
      this.stand(stops.some((one) => one.id === stood?.at) ? stood!.at : SEND);
  }

  /** Every question now asked counts as answered, but not one that comes of another answer. */
  meetAll(): void {
    this.#met = [...this.#met, ...this.#stops().map((one) => one.id)];
  }

  /** Asked again on the way down: what it held no longer applies. */
  forget(gone: (id: string) => boolean): void {
    this.#met = this.#met.filter((id) => !gone(id));
  }

  /** Stands on a stop, what was open closed as it was. */
  stand(id: string): void {
    this.at = id;
    this.close();
    this.going = false;
    this.steps += 1;
    this.#met = [...this.#met.filter((one) => one !== id), id];
  }

  /** Stands on a question and opens it, the caret in its line unless the keys go on. */
  goTo(id: string, typing = true): void {
    const drawn = this.open && this.at === id ? this.offer : undefined;
    this.stand(id);
    const { stop } = this;
    if (stop?.asks === undefined) return;
    this.open = true;
    this.offer = drawn;
    this.typing = typing && stop.asks === "line";
    this.typed = stop.begins ?? "";
    this.mark = undefined;
    this.#touched = false;
  }

  /** A choice, or a line, left holding what it held. */
  close(): void {
    this.open = false;
    this.typing = false;
    this.offer = undefined;
  }

  type(typed: string, mark?: string): void {
    this.typed = typed;
    this.mark = mark;
    this.#touched = true;
  }

  /** From the line to the keys, on the row it had marked. */
  toKeys(): void {
    this.typing = false;
  }

  /** Back into the line, or into the question stood on. */
  toLine(): void {
    if (!this.open) this.goTo(this.at);
    else if (this.stop?.asks === "line") this.typing = true;
  }

  /**
   * One along: through the rows of what is open, round their ends while typing
   * or choosing, and past them to the next stop otherwise.
   */
  move(by: 1 | -1): void {
    this.going = false;
    const rows = this.#takeable;
    const at = rows.findIndex((row) => row.key === this.marked?.key);
    const next = at + by;
    if (this.typing || this.choosing) {
      if (rows.length === 0) return;
      this.mark = rows[(next + rows.length) % rows.length]?.key;
      this.#touched = true;
      return;
    }
    if (this.open && next >= 0 && next < rows.length) {
      this.mark = rows[next]?.key;
      this.#touched = true;
      return;
    }
    const to = this.#beside(by);
    if (to !== undefined) this.stand(to);
  }

  #beside(by: 1 | -1): string | undefined {
    const stops = this.#stops();
    const at = stops.findIndex((one) => one.id === this.at);
    // The one stood on has gone, and the walk goes on from the first.
    return (at === -1 ? stops[0] : stops[at + by])?.id;
  }

  /** Takes the row a pointer pressed. */
  press(row: Option): void {
    this.#touched = true;
    this.take(row);
  }

  /** Takes a row, the one stood on unless another is given. */
  take(row = this.marked): void {
    if (row === undefined || !takeable(row)) return;
    if (row.into !== undefined) {
      this.#touched = true;
      row.into();
      return;
    }
    if (row.take === undefined) return;
    row.take();
    this.close();
    this.going = true;
  }

  /** On into the row stood on, where it leads further in. */
  into(): void {
    if (this.open && this.marked?.into !== undefined) this.take();
  }

  /** On to the next question to be asked, else to one still wanting, else to the end. */
  onward(): void {
    const stops = this.#stops();
    const rest = stops
      .slice(stops.findIndex((one) => one.id === this.at) + 1)
      .filter((one) => one.asks !== undefined);
    const next =
      rest.find(
        (one) =>
          one.wanting === true ||
          (one.passed !== true && !this.#met.includes(one.id)),
      ) ?? stops.find((one) => one.wanting === true);
    if (next === undefined) this.stand(SEND);
    else this.goTo(next.id);
  }

  /**
   * One step back: up a level, or what was typed gone, or else the question
   * before, opened on what it holds.
   */
  back(): void {
    if (this.open && !this.typing) {
      if (this.offer?.up?.() === true) return;
      if (this.typed !== "" && this.offer?.up === undefined) {
        this.type("");
        return;
      }
    }
    const stops = this.#stops();
    const at = stops.findIndex((one) => one.id === this.at);
    const before = stops.slice(0, at).findLast((one) => one.asks !== undefined);
    if (before === undefined) return;
    this.goTo(before.id, this.typing);
  }

  /**
   * What is open is answered by the row stood on, where a person can be taken
   * to mean it: any choice, and a line they typed in or walked. A row that
   * leads further in is gone into instead. Whether what is open is done with.
   */
  answer(): boolean {
    if (!this.open) return true;
    const row = this.marked;
    if (row?.into !== undefined) {
      this.take(row);
      return false;
    }
    if (!this.choosing && !this.#touched) return true;
    if (row === undefined) return false;
    this.take(row);
    return true;
  }
}
