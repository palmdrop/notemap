/** What the drain command's subtitle says, or nothing where nothing waits. */
export function waitingSaid(count: number): string | null {
  return count === 0 ? null : `${String(count)} waiting to send`;
}
