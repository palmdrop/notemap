import { readFileSync } from "node:fs";
import { getCACertificates, setDefaultCACertificates } from "node:tls";

const MARKER = "-----BEGIN CERTIFICATE-----";

/**
 * Trusts the PEM file at `path` on top of the roots Node ships with, and does
 * nothing where none is given. A file that cannot be read, or read as a
 * certificate, is handed to `failed` rather than thrown, and the roots are left
 * as they were.
 */
export function trusting(
  path: string | undefined,
  failed: (path: string, error: unknown) => void,
  read: (path: string) => string = (file) => readFileSync(file, "utf8"),
  trust: (certificates: readonly string[]) => void = setDefaultCACertificates,
  roots: () => readonly string[] = () => getCACertificates("default"),
): void {
  if (path === undefined || path === "") return;

  try {
    const pem = read(path);
    // Node adds nothing for a file without one, and says nothing either.
    if (!pem.includes(MARKER)) throw new Error(`No certificate in ${path}`);
    trust([...roots(), pem]);
  } catch (error) {
    failed(path, error);
  }
}
