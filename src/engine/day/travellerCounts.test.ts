import { expect, it } from 'vitest';
import { apply, buildGame, until, type SeatSpec } from '../testing/builders';
import { detectWin, travellerEndgame } from '../resolution/wins';
import { canVote, deadVoteToken, exileThreshold } from './nominations';
import { voteTargets, votesToPutOnBlock } from './votes';

const seats: SeatSpec[] = [
  ['Ann', 'imp'],
  ['Ben', 'chef'],
  ['Cam', 'monk'],
  ['Dee', 'thief', 'good'],
  ['Eva', 'bureaucrat', 'good'],
  ['Flo', 'gunslinger', 'good'],
  ['Gus', 'judge', 'good'],
];
const day = buildGame(seats, until({ kind: 'day', day: 1 }));

it('counts the Demon in the final three even with four living good Travellers', () => {
  expect(voteTargets(day, null)).toMatchObject({ alive: 7, travellers: 4, needed: 4 });
  expect(travellerEndgame(day)).toMatchObject({ nonTravellers: 3, finalThree: true });
  expect(detectWin(day)).toBeNull();
  expect(detectWin(apply(day, { type: 'Executed', playerId: 'cam' }))).toEqual({
    winner: 'evil',
    reason:
      'Of 6 living players, 4 are Travellers. Only 2 non-Travellers remain, including the Demon.',
  });
  expect(detectWin(apply(day, { type: 'Executed', playerId: 'ann' }))?.winner).toBe('good');
  expect(travellerEndgame(buildGame(seats.slice(0, 3)))).toBeNull();
});

it('removes an exiled Traveller from the voting minimum immediately, regardless of their dead vote', () => {
  const exiled = apply(day, { type: 'Exiled', playerId: 'dee' });
  expect(deadVoteToken(exiled, 'dee')).toBe('available');
  expect(canVote(exiled, null, 'dee')).toBe(true);
  const spent = apply(exiled, { type: 'DeadVoteSet', playerId: 'dee', spent: true });
  expect(canVote(spent, null, 'dee')).toBe(false);
  for (const state of [exiled, spent]) {
    expect(detectWin(state)).toBeNull();
    expect(travellerEndgame(state)).toMatchObject({
      nonTravellers: 3,
      travellers: 3,
      finalThree: true,
    });
    expect(votesToPutOnBlock(state)).toBe(3);
    expect(exileThreshold(state)).toBe(4);
  }
});

it('counts a Hindu return and an ordinary Traveller the same way regardless of alignment', () => {
  const start = buildGame(
    [...seats.slice(0, 3), ['Dee', 'poisoner']],
    [
      { type: 'StorytellerCharacterAdded', characterId: 'hindu' },
      ...until({ kind: 'day', day: 1 }),
    ],
  );
  const returned = apply(
    start,
    { type: 'Executed', playerId: 'dee' },
    { type: 'HinduReincarnated', playerId: 'dee', characterId: 'thief' },
    { type: 'HinduIntroduced', playerId: 'dee' },
  );
  const regular = buildGame(seats.slice(0, 4), until({ kind: 'day', day: 1 }));
  expect(travellerEndgame(returned)).toEqual(travellerEndgame(regular));
  expect(voteTargets(returned, null)).toEqual(voteTargets(regular, null));
});

it('keeps a seemingly dead Zombuul out of the public count without removing it from the win count', () => {
  const state = buildGame(
    [['Ann', 'zombuul'], ...seats.slice(1, 5)],
    [
      ...until({ kind: 'day', day: 1 }),
      { type: 'PlayerSeemedToDie', playerId: 'ann', cause: 'execution' },
    ],
    'bad-moon-rising',
  );
  expect(voteTargets(state, null)).toMatchObject({ alive: 4, travellers: 2, needed: 2 });
  expect(travellerEndgame(state)).toMatchObject({ alive: 5, nonTravellers: 3, finalThree: true });
  expect(detectWin(state)).toBeNull();
});
