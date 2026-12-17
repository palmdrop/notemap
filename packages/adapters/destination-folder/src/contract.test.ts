import { folderContract } from "./testing";
import { memoryFolder } from "./testing/memory";

folderContract({
  name: "memory",
  open: (options) => Promise.resolve(memoryFolder(options)),
});
