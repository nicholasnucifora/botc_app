/** The Storyteller's slot, defaulting to the bottom of the circle. */
export function storytellerSlotFor(seatCount: number, slot: number | null | undefined): number {
  const slots = seatCount + 1;
  return slot === null || slot === undefined ? Math.floor(slots / 2) : slot % slots;
}

/** A place at a table laid out on a grid: rows from 1, and columns from 1 in halves of a place. */
export interface TableCell {
  row: number;
  column: number;
}

/**
 * Where each slot goes round a table three places wide, clockwise from the top middle as in the
 * circle: for when each place needs more room than the circle has. It's the same on both sides:
 * three along the top, two or three along the bottom, and the rest down the sides.
 */
export function tableCells(slots: number): TableCell[] {
  const top = slots >= 5 ? 3 : 1;
  const bottom = slots % 2 === 1 ? (slots >= 3 ? 2 : 0) : slots >= 6 ? 3 : 1;
  const side = (slots - top - bottom) / 2;
  const [left, middle, right] = [1, 3, 5];
  const along = (columns: number[], row: number) => columns.map((column) => ({ row, column }));
  const down = (column: number) => Array.from({ length: side }, (_, i) => ({ row: i + 2, column }));
  return [
    { row: 1, column: middle },
    ...(top === 3 ? along([right], 1) : []),
    ...down(right),
    ...along(bottom === 3 ? [right, middle, left] : bottom === 2 ? [4, 2] : [], side + 2),
    ...(bottom === 1 ? along([middle], side + 2) : []),
    ...down(left).reverse(),
    ...(top === 3 ? along([left], 1) : []),
  ];
}
