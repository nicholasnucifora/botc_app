import { describe, expect, it } from 'vitest';
import { storytellerSlotFor, tableCells } from './seatLayout';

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
