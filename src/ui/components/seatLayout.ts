/** The Storyteller's slot, defaulting to the bottom of the circle. */
export function storytellerSlotFor(seatCount: number, slot: number | null | undefined): number {
  const slots = seatCount + 1;
  return slot === null || slot === undefined ? Math.floor(slots / 2) : slot % slots;
}

/** Where things go on the circle, in hundredths of its width (the heights too). */
export interface CircleLayout {
  slots: number;
  /** How wide each token is. */
  token: number;
  radius: number;
  height: number;
  /** The middle of a slot (0 = top, clockwise), or a point on the same line nearer the centre. */
  point: (slot: number, radius?: number) => { x: number; y: number };
}

/** Room under a token in hundredths of the width, including a gap before the next token. */
const ONE_NAME = 10;
const TWO_NAMES = 14;

/**
 * The circle for a number of slots. When it names the characters too it's an oval: tall enough
 * that the seats down each side fit both names before the next token.
 */
export function circleLayout(
  slots: number,
  withRoles = false,
  spaceForNames = false,
  centreBottom = false,
): CircleLayout {
  // Same rotation as DayTable. Only the drawing moves, never the actual seat numbers.
  const offset = centreBottom && slots % 2 ? 0.5 : 0;
  const oval = withRoles || spaceForNames;
  const token = slots <= 7 ? 18 : slots <= 10 ? 16 : slots <= 13 ? 14 : slots <= 17 ? 12.5 : 11;
  const radius = oval ? 38 : 50 - token / 2 - 5; // room for names under the bottom seats
  const spacing = token + (withRoles ? TWO_NAMES : ONE_NAME);
  const tall = oval ? Math.max((100 - spacing) / 2, (spacing * slots) / (2 * Math.PI)) : radius;
  const middle = oval ? token / 2 + tall : 50;
  return {
    slots,
    token,
    radius,
    height: oval ? 2 * tall + spacing : 100,
    point: (slot, r = radius) => {
      const angle = -Math.PI / 2 + ((slot + offset) * 2 * Math.PI) / slots;
      return {
        x: 50 + r * Math.cos(angle),
        y: middle + (r / radius) * tall * Math.sin(angle),
      };
    },
  };
}

/** How far below a token each name is: as on a narrow phone, where they take up the most. */
const NAMES_BELOW = {
  player: { from: 0.6, to: 7 },
  character: { from: 7.5, to: 11 },
};

/**
 * How far a name can reach to each side of the seat it's under before it would run into another
 * token: round the oval, the next one down is partly level with it. 100 if there's nothing in the
 * way. The styles do the rest (see .with-roles).
 */
export function nameRoom(
  { slots, token, point }: CircleLayout,
  slot: number,
  name: keyof typeof NAMES_BELOW,
): { left: number; right: number } {
  const seat = point(slot);
  const below = ({ y }: { y: number }, of: keyof typeof NAMES_BELOW) => ({
    top: y + token / 2 + NAMES_BELOW[of].from,
    bottom: y + token / 2 + NAMES_BELOW[of].to,
  });
  const { top, bottom } = below(seat, name);
  const reach = token / 2 + 0.6; // a little space around each token
  let left = 100;
  let right = 100;
  for (let other = 0; other < slots; other++) {
    if (other === slot) continue;
    const { x, y } = point(other);
    if (name === 'player' && y < seat.y) {
      // Next to the top seat, the character's name there is level with this one. A name is better
      // over the edge of a token than over another name, so it stays where it is.
      const above = below({ y }, 'character');
      if (above.bottom > top && above.top < bottom) return { left: 100, right: 100 };
    }
    const apart = Math.max(top - y, y - bottom, 0);
    if (apart >= reach) continue;
    const half = Math.sqrt(reach ** 2 - apart ** 2);
    if (x > seat.x) right = Math.min(right, x - half - seat.x);
    else left = Math.min(left, seat.x - x - half);
  }
  return { left, right };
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
