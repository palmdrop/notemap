import { readFileSync } from "node:fs";
import { getCACertificates, setDefaultCACertificates } from "node:tls";

/** Trusts the PEM file at `path` on top of the roots Node ships with; does nothing where none is given. */
export function trusting(
  path: string | undefined,
  read: (path: string) => string = (file) => readFileSync(file, "utf8"),
  trust: (certificates: string[]) => void = setDefaultCACertificates as (
    certificates: string[],
  ) => void,
  roots: () => string[] = () => getCACertificates("default"),
): void {
  if (path === undefined || path === "") return;
  trust([...roots(), read(path)]);
}
