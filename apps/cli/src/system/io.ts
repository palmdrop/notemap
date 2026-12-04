/** Where a command speaks: the result on standard output, what a person reads on standard error. */
export type Io = {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
};

export const processIo: Io = {
  out: (line) => {
    process.stdout.write(`${line}\n`);
  },
  err: (line) => {
    process.stderr.write(`${line}\n`);
  },
};

export const said = (error: unknown): string =>
  error instanceof Error && error.message !== ""
    ? error.message
    : String(error);
