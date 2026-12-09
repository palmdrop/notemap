import { readFileSync } from "node:fs";

import { startKarakeepServer } from "@notemap/destination-karakeep/testing";
import { readFixture } from "@notemap/seed";

import { listsIn } from "./lists";

const port = Number(process.env["PORT"] ?? "8080");
const fixtures = process.env["FIXTURES"];

const server = await startKarakeepServer({
  port,
  host: "0.0.0.0",
  ...(process.env["KARAKEEP_KEY"] === undefined
    ? {}
    : { key: process.env["KARAKEEP_KEY"] }),
});

if (fixtures !== undefined) {
  server.holds(
    listsIn(readFixture(JSON.parse(readFileSync(fixtures, "utf8")))),
  );
}

console.log(`a fake Karakeep on ${String(port)}`);

// Nothing is held that outlives the process, so there is nothing to wait for.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => process.exit(0));
}
