import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import { stepNotices } from '../night/brief';
import { buildNightPlan } from '../night/plan';
import { votesToPutOnBlock } from '../day/votes';
import { seatEventsFor } from '../setup/randomDeal';
import { apply, buildGame, until, type SeatSpec } from '../testing/builders';
import { proposeLeave } from './leave';

let ids = 0;
const newId = () => `r${++ids}`;

const SEATS: SeatSpec[] = [
  ['Ann', 'imp'],
  ['Ben', 'spy'],
  ['Cat', 'empath'],
  ['Dan', 'chef'],
  ['Eve', 'monk'],
  ['Fin', 'saint'],
  ['Gus', 'slayer'],
];

describe('a player leaves the game', () => {
  it('they are dead from then on: not counted for votes', () => {
    const state = buildGame(SEATS, until({ kind: 'day', day: 1 }));
    expect(votesToPutOnBlock(state)).toBe(4);
    const after = apply(state, ...proposeLeave(state, 'dan', {}, newId).events);
    expect(after.players.dan!.alive).toBe(false);
    expect(after.deaths.at(-1)).toMatchObject({ playerId: 'dan', cause: 'left' });
    expect(votesToPutOnBlock(after)).toBe(3);
  });

  it('also at night: their step drops out of the night', () => {
    const state = buildGame(SEATS, until({ kind: 'night', night: 2 }));
    const after = apply(state, ...proposeLeave(state, 'eve', {}, newId).events);
    expect(buildNightPlan(after, TROUBLE_BREWING, 2).map((s) => s.id)).not.toContain('monk');
  });

  it('★ the Demon leaving: a Minion may take over, or good wins', () => {
    const state = buildGame(SEATS, until({ kind: 'day', day: 1 }));
    const ask = proposeLeave(state, 'ann', {}, newId);
    expect(ask.decisions.map((d) => d.id)).toEqual(['newDemon']);
    const takeOver = proposeLeave(state, 'ann', { newDemon: 'ben' }, newId);
    expect(takeOver.win).toBeNull();
    expect(apply(state, ...takeOver.events).players.ben!.characterId).toBe('imp');
    expect(proposeLeave(state, 'ann', { newDemon: 'none' }, newId).win?.winner).toBe('good');
  });
});

describe('remembered seating', () => {
  const people = ['Ann', 'Ben', 'Cat', 'Dan'].map((name) => ({ name, rosterId: name }));

  it('sits everyone as last time (and the Storyteller too), new people at the end', () => {
    let n = 0;
    const events = seatEventsFor(people, () => `p${++n}`, Math.random, {
      rosterIds: ['Cat', 'Ann', 'Dan', 'Ben'],
      storytellerSlot: 2,
    });
    const state = buildGame([], events.slice(0));
    expect(state.seating.map((id) => state.players[id]!.name)).toEqual([
      'Cat',
      'Ann',
      'Dan',
      'Ben',
    ]);
    expect(state.storytellerSlot).toBe(2);

    const more = [...people, { name: 'Eve', rosterId: 'Eve' }];
    const bigger = buildGame(
      [],
      seatEventsFor(more, () => `q${++n}`, Math.random, {
        rosterIds: ['Cat', 'Ann', 'Dan', 'Ben'],
        storytellerSlot: 2,
      }),
    );
    expect(bigger.seating.map((id) => bigger.players[id]!.name)).toEqual([
      'Cat',
      'Ann',
      'Dan',
      'Ben',
      'Eve',
    ]);
    // A different table size: the Storyteller's spot isn't copied.
    expect(bigger.storytellerSlot).toBeNull();
  });
});

describe('registration warnings', () => {
  it('the Empath brief warns at the top when a neighbour (the Spy) might register differently', () => {
    const state = buildGame(SEATS, until({ kind: 'night', night: 1 }));
    const step = buildNightPlan(state, TROUBLE_BREWING, 1).find((s) => s.id === 'empath')!;
    const notices = stepNotices(state, step, 1, newId);
    expect(notices.some((n) => n.tone === 'warning' && n.text.startsWith('Your call:'))).toBe(true);
  });
});
