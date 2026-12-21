/** What the adapter itself decided, as opposed to what the medium said. */
export class Refused extends Error {}

/** The medium, the network or the credential: something a later attempt may find different. */
export class Unreachable extends Error {}
