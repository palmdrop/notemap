import type { Client } from "@notemap/client";

import type { Supplied } from "./asked";
import { capturing, chosen, described, excerpt, landing } from "./note";

/** What the form holds when it is submitted. */
export type Values = {
  readonly text: string;
  readonly tags: readonly string[];
  readonly newTags: string;
  readonly files: readonly string[];
  /** By trigger tag, values for what its template asks, gathered from the form's own fields. */
  readonly asked?: Supplied;
};

/**
 * Raycast's own part, as little of it as this needs: `failing` turns the toast
 * the form is showing into a failure and leaves the form as it is, `leaving`
 * says one line and leaves the form behind.
 */
export type Form = {
  readonly open: () => Client;
  readonly failing: (title: string, message: string) => void;
  readonly leaving: (said: string) => Promise<void>;
  /** Long enough for a pool that answers to answer, short enough not to hold the form. */
  readonly settleMs: number;
};

const whole = (landed: boolean | undefined, said: string) =>
  landed === true ? `Captured — ${said}` : `Waiting to send — ${said}`;

const why = (error: unknown, otherwise: string) =>
  error instanceof Error && error.message !== "" ? error.message : otherwise;

const partly = (error: unknown, said: string) =>
  `Captured, but not all of it — ${excerpt(why(error, said))}`;

const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * What the capture form does with what it was given: captures through a whole
 * client, so a note made while the daemon is unreachable waits in the outbox
 * for the drain command rather than being lost, and says which of the two
 * happened.
 *
 * The client is closed before anything that leaves the form: leaving ends this
 * process, so whatever is still on the wire has to be abandoned and written
 * back first rather than left leased.
 */
export async function submitting(form: Form, values: Values): Promise<void> {
  const said = described(values.text, values.files);
  const client = form.open();
  let line: string | undefined;

  try {
    const captured = await capturing(client, {
      channel: "raycast",
      text: values.text,
      files: values.files,
      tags: chosen(values.tags, values.newTags),
      ...(values.asked === undefined ? {} : { arguments: values.asked }),
    });

    if (captured.kind === "refused") {
      // Stays on the form, which still holds the words: leaving would take them
      // with it, and there is nothing captured to leave over.
      form.failing("Nothing was captured", why(captured.error, said));
      return;
    }

    if (captured.kind === "partly") console.error(captured.error);

    // Whichever comes first: a pool that answered, or a wait worth no more of
    // the person's time. What is still waiting, the drain command sends.
    const landed = await Promise.race([
      landing(client),
      pause(form.settleMs).then(() => undefined),
    ]);

    line =
      captured.kind === "partly"
        ? partly(captured.error, said)
        : whole(landed, said);
  } catch (error) {
    // Past the capture the note is in the outbox and safe, so anything that
    // fails here is no longer a failure to capture.
    console.error(error);
    line = partly(error, said);
  } finally {
    await client.close();
  }

  if (line !== undefined) await form.leaving(line);
}
