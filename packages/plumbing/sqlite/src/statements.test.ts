import { DatabaseSync } from "node:sqlite";

import { describe, expect, it, vi } from "vitest";

import { PREPARED_CAP, statements } from "./statements";

const nth = (n: number) => `SELECT ${String(n)} AS n`;

function counted() {
  const connection = new DatabaseSync(":memory:");
  const prepare = vi.spyOn(connection, "prepare");
  return { connection, prepare, query: statements(connection).query };
}

describe("prepared statements", () => {
  it("prepares a statement once however often it is asked for", () => {
    const { prepare, query } = counted();

    query<{ n: number }>(nth(1)).get();
    query<{ n: number }>(nth(1)).get();

    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("lets the least recently asked for go past the cap", () => {
    const { prepare, query } = counted();

    for (let n = 0; n <= PREPARED_CAP; n += 1) query(nth(n)).get();
    prepare.mockClear();

    query(nth(0)).get();

    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("keeps one asked for again while others were added", () => {
    const { prepare, query } = counted();

    query(nth(0)).get();
    for (let n = 1; n < PREPARED_CAP; n += 1) query(nth(n)).get();
    query(nth(0)).get();
    query(nth(PREPARED_CAP)).get();
    prepare.mockClear();

    query(nth(0)).get();

    expect(prepare).not.toHaveBeenCalled();
  });
});
