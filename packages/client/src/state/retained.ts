import { writable, type Writable } from "../observable/observable";
import { emptyState, type ClientState } from "./cache";
import { retained } from "./retention";

/** The client's state, every write to which passes through retention, so no path can forget it. */
export function retainedState(): Writable<ClientState> {
  const unretained = writable<ClientState>(emptyState());
  return {
    get: () => unretained.get(),
    set: (value) => unretained.set(retained(value)),
    update: (change) =>
      unretained.update((current) => retained(change(current))),
    changes: unretained.changes,
  };
}
