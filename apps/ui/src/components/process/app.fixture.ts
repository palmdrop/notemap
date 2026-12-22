import type { BeforeNavigate } from "@sveltejs/kit";

/**
 * Stands in for `$app/navigation`, `$app/paths` and `$app/state` on the
 * process surface: mock each with `() => import("./app.fixture")`.
 *
 * Leaving the surface needs a router, and there is none outside the app. Every
 * navigation passes the guard the layout installs, as it does in the app.
 */
export const went = {
  to: [] as string[],
  /** What each navigation in `to` carried: history state, and whether it replaced. */
  with: [] as unknown[],
  guard: undefined as ((navigation: BeforeNavigate) => unknown) | undefined,
};

export function goto(url: string | URL, options?: unknown): Promise<void> {
  const at = new URL(String(url), "http://localhost");
  let cancelled = false;
  went.guard?.(navigation("goto", at, () => (cancelled = true)));
  if (!cancelled) {
    went.to.push(typeof url === "string" ? url : `${at.pathname}${at.search}`);
    went.with.push(options);
  }
  return Promise.resolve();
}

function navigation(
  type: "goto" | "popstate" | "link",
  to: URL,
  cancel: () => void,
): BeforeNavigate {
  return {
    type,
    from: null,
    to: { url: to, params: null, route: { id: null } },
    willUnload: false,
    ...(type === "popstate" ? { delta: -1 } : {}),
    cancel,
    complete: Promise.resolve(),
  } as BeforeNavigate;
}

/** The system's back, as the browser sends it: past the guard, or held by it. */
export function goneBack(): boolean {
  let cancelled = false;
  went.guard?.(
    navigation(
      "popstate",
      new URL("http://localhost/"),
      () => (cancelled = true),
    ),
  );
  return !cancelled;
}

export function resolve(path: string, params?: Record<string, string>): string {
  return params === undefined
    ? path
    : Object.entries(params).reduce(
        (made, [key, value]) => made.replace(`[${key}]`, value),
        path,
      );
}

export const page = {
  url: new URL("http://localhost/items/one/process"),
  route: { id: "/items/[id]/process" },
};
