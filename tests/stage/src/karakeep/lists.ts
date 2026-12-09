import type { ListRow } from "@notemap/destination-karakeep/testing";
import type { Fixture } from "@notemap/seed";

const KARAKEEP = "karakeep";

/** Every list a fixture's Karakeep templates name, so browsing offers them. */
export function listsIn(fixture: Fixture): readonly ListRow[] {
  const keeps = new Set(
    fixture.destinations
      .filter((each) => each.kind === KARAKEEP)
      .map((each) => each.name),
  );

  const ids = fixture.templates.flatMap((each) => {
    const list = each.arguments["list"];
    return keeps.has(each.destination) && typeof list === "string"
      ? [list]
      : [];
  });

  return [...new Set(ids)].map((id) => ({ id, name: id }));
}
