export { Refused } from "@notemap/destination-folder";

/**
 * A name taken between the walk and the write. A later attempt walks past
 * whatever took it, or finds its own copy there, so it is retried.
 */
export class Contended extends Error {}
