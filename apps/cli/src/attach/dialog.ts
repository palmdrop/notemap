import type { Place } from "#config/paths";
import { firstOf, type Ran, type Running } from "#system/run";

const lines = (ran: Ran) =>
  ran.code !== 0
    ? []
    : ran.stdout
        .toString("utf8")
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "");

const zenity = (run: Running) => () =>
  run("zenity", [
    "--file-selection",
    "--multiple",
    "--separator=\n",
    "--title=Attach to a note",
  ]).then(lines);

const kdialog = (run: Running, home: string) => () =>
  run("kdialog", [
    "--getopenfilename",
    home,
    "--multiple",
    "--separate-output",
    "--title",
    "Attach to a note",
  ]).then(lines);

const mac = (run: Running) => () =>
  run("osascript", [
    "-e",
    'set chosen to choose file with prompt "Attach to a note" with multiple selections allowed',
    "-e",
    "set paths to {}",
    "-e",
    "repeat with one in chosen",
    "-e",
    "set end of paths to POSIX path of one",
    "-e",
    "end repeat",
    "-e",
    "set AppleScript's text item delimiters to linefeed",
    "-e",
    "paths as text",
  ]).then(lines);

/**
 * The files picked in the system's own dialog, or none where it was cancelled.
 * On KDE its own dialog first; anywhere else on Linux, GTK's.
 */
export function dialogFiles(
  place: Place,
  run: Running,
): Promise<readonly string[]> {
  if (place.platform === "darwin") return mac(run)();
  const kde = (place.env["XDG_CURRENT_DESKTOP"] ?? "")
    .toUpperCase()
    .includes("KDE");
  const tries = kde
    ? [kdialog(run, place.home), zenity(run)]
    : [zenity(run), kdialog(run, place.home)];
  return firstOf(tries, "zenity or kdialog");
}
