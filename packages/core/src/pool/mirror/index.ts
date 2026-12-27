import { recordFor } from "./mirror";
import type { PoolPorts } from "#types/api/ports";
import type { MirrorRecord, MirrorSubject } from "#types/domain/mirror";

export interface MirrorApi {
  /** What the mirror would write for this now, or nothing if it has gone. */
  recordFor(subject: MirrorSubject): Promise<MirrorRecord | undefined>;
}

export function mirrorApi(ports: PoolPorts): MirrorApi {
  return { recordFor: (subject) => recordFor(ports, subject) };
}
