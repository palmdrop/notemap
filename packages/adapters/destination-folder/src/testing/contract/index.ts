import type { FolderFixture } from "../folder";
import { appending } from "./appending";
import { assets } from "./assets";
import { creating } from "./creating";
import { deciding } from "./deciding";
import { placingAlone } from "./placing";
import { previewing } from "./previewing";
import { rendering } from "./rendering";

/** Every behaviour both folder kinds share, as `describe` blocks against `fixture`. */
export function folderContract(fixture: FolderFixture): void {
  creating(fixture);
  appending(fixture);
  deciding(fixture);
  rendering(fixture);
  assets(fixture);
  previewing(fixture);
  placingAlone(fixture);
}
