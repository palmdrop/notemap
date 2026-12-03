import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expanded } from "#config/paths";

/**
 * Words as a shell would split them: quotes hold spaces, and a backslash keeps
 * the character after it, which is how a terminal escapes a dropped path.
 */
function split(text: string): string[] {
  const words: string[] = [];
  let word = "";
  let quote: string | undefined;
  let started = false;

  for (let at = 0; at < text.length; at += 1) {
    const char = text[at] ?? "";
    if (quote !== undefined) {
      if (char === quote) quote = undefined;
      else word += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      started = true;
    } else if (char === "\\" && at + 1 < text.length) {
      at += 1;
      word += text[at] ?? "";
      started = true;
    } else if (/\s/u.test(char)) {
      if (started) words.push(word);
      word = "";
      started = false;
    } else {
      word += char;
      started = true;
    }
  }
  if (quote !== undefined) return [];
  if (started) words.push(word);
  return words;
}

function pathOf(word: string, home: string): string | undefined {
  if (word.startsWith("file://")) {
    try {
      return fileURLToPath(word);
    } catch {
      return undefined;
    }
  }
  const path = expanded(word, home);
  return path.startsWith("/") ? path : undefined;
}

export const isFile = (path: string): boolean => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};

/**
 * The files a paste names, where it names files and nothing else: a path, a
 * `file://` URI, quoted or escaped, one per line or several on one. Anything
 * else is text, and answers nothing.
 */
export function pastedFiles(
  text: string,
  home: string,
  exists: (path: string) => boolean = isFile,
): readonly string[] | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;

  const words = trimmed.includes("\n")
    ? trimmed
        .split(/\r?\n/u)
        .map((line) => line.trim())
        .filter((line) => line !== "")
        .flatMap((line) => {
          const one = split(line);
          return one.length === 1 ? one : [line];
        })
    : split(trimmed);
  if (words.length === 0) return undefined;

  const paths = words.map((word) => pathOf(word, home));
  if (paths.every((path) => path !== undefined && exists(path))) {
    return paths as string[];
  }
  // A terminal that pastes a dropped path as it is, spaces and all.
  const whole = pathOf(trimmed, home);
  return whole !== undefined && exists(whole) ? [whole] : undefined;
}
