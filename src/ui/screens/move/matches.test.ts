import { describe, expect, it } from 'vitest';
import type { Friend } from '../../../app/persistence/db';
import type { Place } from '../../../engine/history/people';
import { likeliestFirst, newcomers, nextEmpty, put, takeOff, type Matches } from './matches';

const person = (name: string, photo?: string): Friend => ({
  id: name.toLowerCase(),
  name,
  active: true,
  addedAt: '2026-11-01T00:00:00.000Z',
  ...(photo && { photo }),
});
const [dom, nick, michael, kid] = ['Dom', 'Nick', 'Michael', 'Michael Kid'].map((n) => person(n));
const places: Place[] = ['Dom', 'Nick', 'Michael'].map((name, i) => ({
  key: `p${i + 1}`,
  person: { name, rosterId: `there-${name}` },
}));
const NOBODY: Matches = new Map();
const who = (matches: Matches) =>
  Object.fromEntries([...matches].map(([key, { name }]) => [key, name]));

describe('putting people in their places', () => {
  it('each goes where they were put, and only there', () => {
    let matches = put(NOBODY, 'p1', dom!);
    matches = put(matches, 'p3', michael!);
    expect(who(matches)).toEqual({ p1: 'Dom', p3: 'Michael' });
    matches = put(matches, 'p2', dom!);
    expect(who(matches)).toEqual({ p2: 'Dom', p3: 'Michael' });
  });

  it('someone else in a place takes it over, and they swap if they both had one', () => {
    const matches = put(put(NOBODY, 'p1', dom!), 'p3', michael!);
    expect(who(put(matches, 'p3', kid!))).toEqual({ p1: 'Dom', p3: 'Michael Kid' });
    expect(who(put(matches, 'p1', michael!))).toEqual({ p1: 'Michael', p3: 'Dom' });
  });

  it('put back where they already are, nothing changes', () => {
    const matches = put(put(NOBODY, 'p1', dom!), 'p2', nick!);
    expect(who(put(matches, 'p1', dom!))).toEqual(who(matches));
  });

  it('asks about the next empty place, round and round until there are none', () => {
    expect(nextEmpty(places, NOBODY, null)).toBe('p1');
    let matches = put(NOBODY, 'p2', nick!);
    expect(nextEmpty(places, matches, 'p1')).toBe('p3');
    expect(nextEmpty(places, matches, 'p3')).toBe('p1');
    matches = put(put(matches, 'p1', dom!), 'p3', michael!);
    expect(nextEmpty(places, matches, 'p2')).toBeNull();
    expect(nextEmpty(places, takeOff(matches, 'p1'), 'p2')).toBe('p1');
  });
});

describe('who to offer', () => {
  it('is everyone, the likeliest first', () => {
    const list = [person('Zoe'), kid!, dom!, michael!, person('Ann'), person('Mick')];
    const order = (name: string) => likeliestFirst(list, name).map((f) => f.name);
    expect(order('Michael')).toEqual(['Michael', 'Michael Kid', 'Ann', 'Dom', 'Mick', 'Zoe']);
    expect(order(' dom ')).toEqual(['Dom', 'Ann', 'Michael', 'Michael Kid', 'Mick', 'Zoe']);
    expect(order('Dominic')[0]).toBe('Dom');
    expect(order('Yan')).toEqual(['Ann', 'Dom', 'Michael', 'Michael Kid', 'Mick', 'Zoe']);
  });

  it('has the others who look to have played before anyone who does not', () => {
    const list = [person('Ann'), person('Zoe'), dom!, michael!, kid!];
    expect(likeliestFirst(list, 'Dom', ['Dom', 'zoe', 'Michael']).map((f) => f.name)).toEqual([
      'Dom',
      'Michael',
      'Zoe',
      'Ann',
      'Michael Kid',
    ]);
  });

  it("has anyone whose name isn't on that list as new, with the photo they have here", () => {
    const added = newcomers(places, [person('nick '), kid!], ({ name }) =>
      name === 'Dom' ? 'data:image/jpeg;base64,AAAA' : undefined,
    );
    expect(added.map(({ name, photo, active }) => ({ name, photo, active }))).toEqual([
      { name: 'Dom', photo: 'data:image/jpeg;base64,AAAA', active: false },
      { name: 'Michael', photo: undefined, active: false },
    ]);
    expect(new Set(added.map((f) => f.id)).size).toBe(2);
  });
});
