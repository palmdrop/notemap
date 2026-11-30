/**
 * A place said in a line, as the folders that may be cut and the rest that is
 * kept: "notes/deep/" and "todo.md in Vault".
 */
export function folderCut(said: string): {
  readonly head: string;
  readonly end: string;
} {
  const at = said.lastIndexOf("/") + 1;
  return { head: said.slice(0, at), end: said.slice(at) };
}
