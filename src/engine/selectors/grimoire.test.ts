import { expect, it } from 'vitest';
import { apply, buildGame, until } from '../testing/builders';
import { dayUseOn, startingPairsOn } from './grimoire';

it('marks both seats of a recorded clue equally, even on a Spy, and ignores zero and incomplete clues', () => {
  const state = buildGame(
    [
      ['Leo', 'washerwoman'],
      ['Nina', 'librarian'],
      ['Sam', 'investigator'],
      ['Isla', 'monk'],
      ['Owen', 'spy'],
      ['Ella', 'imp'],
    ],
    [
      {
        type: 'StartingInfoSet',
        characterId: 'washerwoman',
        shownCharacterId: 'monk',
        playerIds: ['isla', 'owen'],
      },
      { type: 'StartingInfoSet', characterId: 'librarian', shownCharacterId: null, playerIds: [] },
      {
        type: 'StartingInfoSet',
        characterId: 'investigator',
        shownCharacterId: 'spy',
        playerIds: ['owen'],
      },
      ...until({ kind: 'night', night: 1 }),
    ],
  );
  const marks = startingPairsOn(state, state.players.owen!);
  expect(marks.map((m) => m.characterId)).toEqual(['washerwoman']);
  expect(startingPairsOn(state, state.players.isla!)).toEqual(marks);
  expect(startingPairsOn(state, state.players.nina!)).toEqual([]);
  const next = apply(
    state,
    { type: 'StartingInfoCleared', characterId: 'washerwoman' },
    {
      type: 'StartingInfoSet',
      characterId: 'investigator',
      shownCharacterId: 'spy',
      playerIds: ['owen', 'leo'],
    },
  );
  expect(startingPairsOn(next, next.players.isla!)).toEqual([]);
  expect(startingPairsOn(next, next.players.owen!).map((m) => m.characterId)).toEqual([
    'investigator',
  ]);
});

it('keeps a gained Librarian clue separate from the original', () => {
  const state = buildGame(
    [
      ['Nina', 'librarian'],
      ['Will', 'apprentice', 'good'],
      ['Leo', 'butler'],
      ['Ella', 'imp'],
      ['Isla', 'monk'],
    ],
    [
      { type: 'AbilityGained', playerId: 'will', characterId: 'librarian', cause: 'apprentice' },
      {
        type: 'StartingInfoSet',
        characterId: 'librarian',
        playerIds: ['leo', 'isla'],
        shownCharacterId: 'butler',
      },
      {
        type: 'StartingInfoSet',
        characterId: 'librarian',
        playerId: 'will',
        playerIds: ['leo', 'ella'],
        shownCharacterId: 'butler',
      },
    ],
  );
  expect(startingPairsOn(state, state.players.leo!).map((m) => m.holder.name)).toEqual([
    'Nina',
    'Will',
  ]);
  expect(startingPairsOn(state, state.players.ella!).map((m) => m.holder.name)).toEqual(['Will']);
});

it('shows an available shot at night and follows spending, death and a returned ability', () => {
  const first = buildGame(
    [
      ['Maya', 'virgin'],
      ['Felix', 'slayer'],
      ['Joe', 'bonecollector', 'good'],
    ],
    until({ kind: 'night', night: 1 }),
  );
  expect(dayUseOn(first, first.players.maya!)).toEqual({ characterId: 'virgin', remaining: 1 });
  expect(dayUseOn(first, first.players.felix!)?.remaining).toBe(1);
  const next = apply(
    first,
    { type: 'DawnReached', night: 1 },
    {
      type: 'ReminderAdded',
      reminderId: 'shot',
      label: 'No Ability',
      sourceCharacterId: 'slayer',
      playerId: 'felix',
      sourcePlayerId: null,
      expires: 'never',
    },
    { type: 'PlayerDied', playerId: 'maya', cause: 'other' },
    { type: 'PlayerDied', playerId: 'felix', cause: 'other' },
    { type: 'NightStarted', night: 2 },
  );
  expect(dayUseOn(next, next.players.felix!)?.remaining).toBe(0);
  expect(dayUseOn(next, next.players.maya!)).toBeUndefined();
  const returned = apply(next, {
    type: 'ReminderAdded',
    reminderId: 'returned',
    label: 'Has Ability',
    sourceCharacterId: 'bonecollector',
    playerId: 'felix',
    sourcePlayerId: 'joe',
    expires: 'dusk',
  });
  expect(dayUseOn(returned, returned.players.felix!)?.remaining).toBe(1);
});
