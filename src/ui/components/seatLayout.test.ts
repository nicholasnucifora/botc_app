import { describe, expect, it } from 'vitest';
import {
  circleLayout,
  nameRoom,
  storytellerSlotFor,
  tableCells,
  type CircleLayout,
} from './seatLayout';

it('centres the default Storyteller seat like Day without changing the clockwise order', () => {
  for (let players = 5; players <= 20; players++) {
    const layout = circleLayout(players + 1, false, true, true);
    const host = storytellerSlotFor(players, null);
    expect(layout.point(host).x).toBeCloseTo(50);
    expect(layout.point(host).y).toBeGreaterThan(50);
    expect(layout.point(host + 1).x).toBeLessThan(50);
    expect(layout.point(host - 1).x).toBeGreaterThan(50);
  }
});

/** The table drawn out: which slot is where, each place two characters wide. */
const drawn = (slots: number) => {
  const cells = tableCells(slots);
  const rows = Math.max(...cells.map((c) => c.row));
  return Array.from({ length: rows }, (_, i) => {
    const line = Array(12).fill(' ') as string[];
    cells.forEach(({ row, column }, slot) => {
      if (row === i + 1) line[column * 2 - 1] = String.fromCharCode(97 + slot);
    });
    return line.join('').trimEnd();
  });
};

describe('places round a table three wide', () => {
  it('go clockwise from the top middle, as in the circle', () => {
    expect(drawn(8)).toEqual([
      ' h   a   b', //
      ' g       c',
      ' f   e   d',
    ]);
    expect(drawn(9)).toEqual([
      ' i   a   b', //
      ' h       c',
      ' g       d',
      '   f   e',
    ]);
    expect(drawn(6)).toEqual([' f   a   b', ' e   d   c']);
    expect(drawn(5)).toEqual([' e   a   b', '   d   c']);
    expect(drawn(4)).toEqual(['     a', ' d       b', '     c']);
    expect(drawn(3)).toEqual(['     a', '   c   b']);
    expect(drawn(2)).toEqual(['     a', '     b']);
    expect(drawn(1)).toEqual(['     a']);
  });

  it('are all there, one each, for any number', () => {
    for (let slots = 1; slots <= 30; slots++) {
      const cells = tableCells(slots);
      expect(cells).toHaveLength(slots);
      expect(new Set(cells.map((c) => `${c.row} ${c.column}`)).size).toBe(slots);
    }
  });

  it('has the Storyteller along the bottom unless they sat somewhere else', () => {
    for (let players = 5; players <= 20; players++) {
      const cells = tableCells(players + 1);
      const bottom = Math.max(...cells.map((c) => c.row));
      expect(cells[storytellerSlotFor(players, null)]!.row).toBe(bottom);
    }
    expect(tableCells(8)[storytellerSlotFor(7, 0)]).toEqual({ row: 1, column: 3 });
  });
});

describe('the circle', () => {
  it('is round, with the first slot at the top', () => {
    const { height, radius, point } = circleLayout(8);
    expect(height).toBe(100);
    expect(point(0)).toEqual({ x: 50, y: 50 - radius });
    expect(point(2).x).toBeCloseTo(50 + radius);
    expect(point(2).y).toBeCloseTo(50);
    expect(point(2, 10).x).toBeCloseTo(60);
  });

  it('with the characters named too, is an oval with everything inside it', () => {
    for (let slots = 6; slots <= 21; slots++) {
      const { height, token, point } = circleLayout(slots, true);
      for (let slot = 0; slot < slots; slot++) {
        const { x, y } = point(slot);
        expect(x - token / 2).toBeGreaterThan(0);
        expect(x + token / 2).toBeLessThan(100);
        expect(y - token / 2).toBeGreaterThan(-0.01);
        expect(y + token / 2 + 11).toBeLessThan(height);
      }
    }
  });
});

describe('names under the seats, with the characters named too', () => {
  type Name = 'player' | 'character';
  /**
   * Where one ends up for how wide it is, as the styles work it out (.with-roles). In hundredths of
   * a narrow phone's circle: "Imp" is 7 wide, "Ravenkeeper" 21, "Devil's Advocate" 27.
   */
  const placed = (layout: CircleLayout, slot: number, name: Name, width: number) => {
    const { left, right } = nameRoom(layout, slot, name);
    const middle = (right - left) / 2;
    const least = Math.min(width / 2 - left, middle);
    const most = Math.max(right - width / 2, middle);
    const x = layout.point(slot).x + Math.max(least, Math.min(0, most));
    const edge = 4.2; // the page's margin
    return Math.max(width / 2 - edge, Math.min(x, 100 + edge - width / 2));
  };
  /** How far it's over the nearest token (0: it misses them all). */
  const over = (layout: CircleLayout, slot: number, name: Name, width: number) => {
    const x = placed(layout, slot, name, width);
    const [from, to] = name === 'player' ? [0.6, 7] : [7.5, 11];
    const below = layout.point(slot).y + layout.token / 2;
    const others = Array.from({ length: layout.slots }, (_, i) => i).filter((i) => i !== slot);
    return Math.max(
      ...others.map((other) => {
        const token = layout.point(other);
        const across = Math.max(Math.abs(token.x - x) - width / 2, 0);
        const apart = Math.max(below + from - token.y, token.y - below - to, 0);
        return Math.max(0, layout.token / 2 - Math.hypot(across, apart));
      }),
    );
  };

  it('leaves the tap centre of every night pick clear of other names on narrow phones', () => {
    for (let slots = 9; slots <= 21; slots++) {
      const layout = circleLayout(slots, false, true);
      for (let slot = 0; slot < slots; slot++) {
        expect(over(layout, slot, 'player', 17)).toBeLessThan(layout.token / 2);
      }
    }
  });

  it("stay put when there's room", () => {
    const layout = circleLayout(8, true);
    for (let slot = 0; slot < 8; slot++) {
      for (const name of ['player', 'character'] as const) {
        expect(placed(layout, slot, name, 7)).toBeCloseTo(layout.point(slot).x);
      }
    }
  });

  it('miss every token, however many are playing', () => {
    for (let slots = 6; slots <= 21; slots++) {
      const layout = circleLayout(slots, true);
      for (let slot = 0; slot < slots; slot++) {
        for (const width of [7, 12, 17, 21]) {
          expect(over(layout, slot, 'character', width)).toBe(0);
        }
        // The longest might just touch one, rather than go off the screen.
        for (const width of [25, 27]) {
          expect(over(layout, slot, 'character', width)).toBeLessThan(2.5);
        }
        // Players' names too, apart from the two next to the top seat.
        if (slot > 1 && slot < slots - 1) {
          for (const width of [7, 12, 17]) expect(over(layout, slot, 'player', width)).toBe(0);
          expect(over(layout, slot, 'player', 24)).toBeLessThan(2.5);
        }
      }
    }
  });

  it('next to the top seat, stay out of the way of the name there', () => {
    const layout = circleLayout(14, true);
    for (const slot of [1, 13]) {
      expect(placed(layout, slot, 'player', 21)).toBeCloseTo(layout.point(slot).x);
    }
    // Near the bottom there's no such name, so they move over.
    expect(placed(layout, 5, 'player', 21)).toBeGreaterThan(layout.point(5).x);
    expect(placed(layout, 9, 'player', 21)).toBeLessThan(layout.point(9).x);
  });

  it('are moved away from the next seat down: in near the top, out near the bottom', () => {
    const layout = circleLayout(14, true);
    const moved = (slot: number) => placed(layout, slot, 'character', 21) - layout.point(slot).x;
    expect(moved(1)).toBeLessThan(0);
    expect(moved(13)).toBeCloseTo(-moved(1));
    expect(moved(5)).toBeGreaterThan(0);
    expect(moved(9)).toBeCloseTo(-moved(5));
    expect(moved(0)).toBeCloseTo(0);
  });
});
