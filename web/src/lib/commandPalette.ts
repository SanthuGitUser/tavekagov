/** Window event that opens the ⌘K quick search (handled in TopNav). */
export const OPEN_COMMAND_PALETTE_EVENT = "tavekagov:open-command-palette";

export function openCommandPalette(): void {
  window.dispatchEvent(new Event(OPEN_COMMAND_PALETTE_EVENT));
}
