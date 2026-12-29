let ways = $state(0);

/**
 * Whether something a move asked for is still being drawn or read, beyond the
 * router's own navigation: what the line along the top says.
 */
export const underWay = {
  get now(): boolean {
    return ways > 0;
  },
};

/** Under way until the returned function is called; calling it again does nothing. */
export function begin(): () => void {
  ways += 1;
  let on = true;
  return () => {
    if (!on) return;
    on = false;
    ways -= 1;
  };
}
