/** What Karakeep refused, or the adapter itself decided: a later attempt meets it again. */
export class Refused extends Error {}

/** Karakeep, or the network: something a later attempt may find different. */
export class Unreachable extends Error {}

/**
 * The key itself was refused. Its own class because the two callers read it
 * differently: a delivery retries one, the key having possibly just been
 * replaced, and a person asking now is owed the answer that it is wrong.
 */
export class KeyRefused extends Error {}
