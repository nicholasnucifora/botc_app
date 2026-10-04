/** The Storyteller's slot, defaulting to the bottom of the circle. */
export function storytellerSlotFor(seatCount: number, slot: number | null | undefined): number {
  const slots = seatCount + 1;
  return slot === null || slot === undefined ? Math.floor(slots / 2) : slot % slots;
}
