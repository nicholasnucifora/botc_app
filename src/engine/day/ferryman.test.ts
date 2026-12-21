import { expect, it } from 'vitest';
import { gameEventSchema } from '../model/events';
import { apply, buildGame, until, type SeatSpec } from '../testing/builders';
import {
  deadVoteChange,
  deadVoteToken,
  canVote,
  canDonate,
  beggarTokens,
  ferrymanOffer,
  voteCount,
} from './nominations';

const seats: SeatSpec[] = [
  ['Lenny', 'chef'],
  ['Steve', 'monk'],
  ['Jeff', 'poisoner'],
  ['Emma', 'soldier'],
  ['Ziggy', 'empath'],
  ['Bea', 'mayor'],
  ['Eve', 'imp'],
];
const add = { type: 'StorytellerCharacterAdded', characterId: 'ferryman' } as const;
const remove = { type: 'StorytellerCharacterRemoved', characterId: 'ferryman' } as const;
const day = until({ kind: 'day', day: 1 });
const open = { type: 'NominationsOpened' } as const;
const dusk = { type: 'NightStarted', night: 2 } as const;
const dawn = { type: 'DawnReached', night: 2 } as const;
const yes = { type: 'FerrymanDecided', finalDay: true } as const;
const no = { type: 'FerrymanDecided', finalDay: false } as const;
const die = (playerId: string) => ({ type: 'PlayerDied', playerId, cause: 'other' }) as const;
const mark = (playerId: string) => ({ type: 'DeadVoteSet', playerId, spent: true }) as const;
const three = ['lenny', 'steve', 'jeff'];
const first = [...day, ...three.map(die), open];
const nom = (nominationId: string) =>
  ({ type: 'NominationMade', nominationId, nominatorId: 'ziggy', nomineeId: 'eve' }) as const;
const hand = (nominationId: string, voterId: string, voted = true) =>
  ({ type: 'VoteRecorded', nominationId, voterId, voted }) as const;
const give = (playerId: string) =>
  ({ type: 'VoteTokenGiven', playerId, beggarId: 'vic', alignment: 'good' }) as const;

it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
  'lets one click correct a vote during discussion and restores exactly the named players once on %s',
  (script) => {
    const discussion = buildGame(seats, [add, ...day, ...three.map(die)], script);
    const spent = apply(discussion, deadVoteChange(discussion, 'lenny')!);
    expect(deadVoteToken(spent, 'lenny')).toBe('manual');
    const corrected = apply(spent, deadVoteChange(spent, 'lenny')!);
    expect(deadVoteToken(corrected, 'lenny')).toBe('available');
    const night = apply(corrected, open, ...three.map(mark), dusk, die('emma'));
    expect(ferrymanOffer(night)).toEqual({ day: 2, ids: three, prompt: true, returned: false });
    const returned = apply(night, gameEventSchema.parse(yes), dawn);
    expect(ferrymanOffer(returned)).toMatchObject({ returned: true, prompt: false, ids: three });
    for (const id of [...three, 'emma']) {
      expect(canVote(returned, null, id)).toBe(true);
      expect(deadVoteToken(returned, id)).toBe('available');
    }
    expect(deadVoteChange(returned, 'ziggy')).toBeNull();
    const again = apply(returned, open, ...three.map(mark), mark('emma'), remove, add);
    expect(() => apply(again, yes)).toThrow();
    expect(() => apply(again, no)).toThrow();
    for (const id of [...three, 'emma']) expect(canVote(again, null, id)).toBe(false);
    const extraDay = apply(
      again,
      { type: 'NightStarted', night: 3 },
      { type: 'DawnReached', night: 3 },
    );
    expect(ferrymanOffer(extraDay)).toBeNull();
    expect(deadVoteToken(extraDay, 'lenny')).toBe('manual');
    // Replaying without the decision restores the original spent tokens.
    expect(deadVoteToken(night, 'lenny')).toBe('manual');
  },
);

it('preserves old counted hands and gifts, and lets the returned votes be counted or donated once', () => {
  const state = buildGame(
    [...seats, ['Vic', 'beggar', 'evil']],
    [
      add,
      ...first,
      mark('lenny'),
      nom('first'),
      hand('first', 'steve'),
      give('jeff'),
      dusk,
      die('emma'),
    ],
    'sects-and-violets',
  );
  expect(ferrymanOffer(state)).toMatchObject({ ids: three, prompt: true });
  expect(deadVoteToken(state, 'steve')).toBe('counted');
  expect(deadVoteToken(state, 'jeff')).toBe('given');
  const restored = apply(state, yes, dawn, open);
  expect(voteCount(restored, restored.nominations[0]!)).toBe(1);
  expect(restored.nominations[0]?.ghostVoterIds).toEqual(['steve']);
  expect(beggarTokens(restored, 'vic')).toBe(1);
  expect(canDonate(restored, 'vic', 'jeff')).toBe(true);
  const used = apply(restored, give('jeff'), nom('last'), hand('last', 'steve'));
  expect(deadVoteChange(used, 'steve')).toBeNull();
  expect(canVote(used, null, 'steve')).toBe(false);
  expect(canDonate(used, 'vic', 'jeff')).toBe(false);
  expect(beggarTokens(used, 'vic')).toBe(2);
  expect(deadVoteToken(apply(used, hand('last', 'steve', false)), 'steve')).toBe('available');
});

it('defers for the day, asks again next dawn and allows a different final day with four alive', () => {
  const four = buildGame(seats, [...first, mark('lenny'), dusk, dawn]);
  expect(ferrymanOffer(four)).toBeNull();
  expect(() => apply(four, yes)).toThrow();
  const active = apply(four, add);
  expect(ferrymanOffer(active)).toMatchObject({ prompt: false, ids: ['lenny'] });
  expect(deadVoteToken(apply(active, yes), 'lenny')).toBe('available');
  const later = apply(active, die('emma'), no);
  expect(ferrymanOffer(later)?.prompt).toBe(false);
  expect(deadVoteToken(later, 'lenny')).toBe('manual');
  expect(ferrymanOffer(apply(later, { type: 'NightStarted', night: 3 }))?.prompt).toBe(true);
  expect(
    ferrymanOffer(
      apply(active, { type: 'MastermindTriggered' }, { type: 'NightStarted', night: 3 }),
    )?.prompt,
  ).toBe(true);
});

it('never refunds final-day spending, even if the Ferryman is added after voting', () => {
  const late = buildGame(
    [...seats, ['Vic', 'beggar', 'evil']],
    [
      ...first,
      mark('lenny'),
      dusk,
      die('emma'),
      dawn,
      open,
      mark('emma'),
      nom('last'),
      hand('last', 'steve'),
      give('jeff'),
      add,
    ],
  );
  expect(ferrymanOffer(late)?.ids).toEqual(['lenny']);
  const restored = apply(late, yes);
  expect(deadVoteToken(restored, 'emma')).toBe('manual');
  expect(deadVoteToken(restored, 'steve')).toBe('counted');
  expect(deadVoteToken(restored, 'jeff')).toBe('given');
  expect(deadVoteToken(restored, 'lenny')).toBe('available');
});

it('skips departed players, resurrected players and unspent tokens, and includes a dead Traveller still at the table', () => {
  const dawnState = buildGame(
    [...seats, ['Vic', 'judge', 'good'], ['Kay', 'thief', 'evil']],
    [
      add,
      ...first,
      die('vic'),
      die('kay'),
      mark('lenny'),
      mark('vic'),
      mark('kay'),
      { type: 'TravellerLeft', playerId: 'kay' },
      { type: 'PlayerDied', playerId: 'emma', cause: 'left' },
      dusk,
      { type: 'PlayerResurrected', playerId: 'lenny', cause: 'professor' },
    ],
  );
  expect(ferrymanOffer(dawnState)?.ids).toEqual(['vic']);
  expect(deadVoteToken(dawnState, 'emma')).toBeNull();
  expect(deadVoteToken(apply(dawnState, yes, dawn), 'vic')).toBe('available');
});
it('keeps free Voudon votes free and handles a final day when no votes need returning', () => {
  const night = buildGame(
    [...seats, ['Vic', 'voudon', 'good']],
    [add, ...first, nom('first'), hand('first', 'steve'), dusk, die('emma')],
  );
  expect(ferrymanOffer(night)).toMatchObject({ ids: [], prompt: true });
  const final = apply(night, yes, dawn, open);
  expect(deadVoteChange(final, 'steve')).toBeNull();
  const without = apply(final, { type: 'Exiled', playerId: 'vic' }, mark('steve'));
  expect(canVote(without, null, 'steve')).toBe(false);
});
