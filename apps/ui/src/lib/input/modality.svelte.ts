let keys = $state(false);

/** Where the pointer was at the last pointer event, on the screen. */
let at: { x: number; y: number } | undefined;

/**
 * A browser sends pointer events when the layout moves under a pointer that
 * has not, at the coordinates it was already at: only a change is the person.
 */
function moved(event: PointerEvent): void {
  const was = at;
  at = { x: event.screenX, y: event.screenY };
  if (
    event.type === "pointermove" &&
    was !== undefined &&
    (was.x !== at.x || was.y !== at.y)
  ) {
    keys = false;
  }
}

/** Where the mouse was at its last event, and whether what it is over changed without it moving. */
let mouse: { x: number; y: number } | undefined;
let resting = false;

function moused(event: MouseEvent): void {
  const was = mouse;
  mouse = { x: event.screenX, y: event.screenY };
  resting =
    event.type === "mouseover" &&
    was !== undefined &&
    was.x === mouse.x &&
    was.y === mouse.y;
}

// Listening from the start, so the key that opens something is already seen
// by the time that something asks which way it was opened.
if (typeof window !== "undefined") {
  window.addEventListener("keydown", () => (keys = true), true);
  window.addEventListener(
    "pointerdown",
    (event) => {
      keys = false;
      moved(event);
    },
    true,
  );
  window.addEventListener("pointerover", moved, true);
  window.addEventListener("pointermove", moved, true);
  for (const heard of ["mouseover", "mousemove", "mousedown"] as const) {
    window.addEventListener(heard, moused, true);
  }
}

/**
 * Whether the last thing the person did was a key rather than the pointer:
 * a mark that only the keys need — where they are while rows are selected —
 * is drawn then, and not after a click, where the tint says enough; and a
 * row under a pointer left still draws no hover then.
 */
export const modality = {
  get keys(): boolean {
    return keys;
  },
  /** Whether the pointer is over what it is over because the layout moved, for a `mouseenter` to ask. */
  get resting(): boolean {
    return resting;
  },
};
