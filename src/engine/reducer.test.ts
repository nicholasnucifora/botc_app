import { describe, expect, it } from 'vitest';
import type { GameEvent } from './model/events';
import { applyEvent, InvalidEventError, replay } from './reducer';

const created: GameEvent = { type: 'GameCreated', gameId: 'g1', scriptId: 'trouble-brewing' };
const seat = (playerId: string, seatIndex: number): GameEvent => ({
  type: 'PlayerSeated',
  playerId,
  name: playerId.toUpperCase(),
  seatIndex,
});

describe('reducer', () => {
  it('seats players clockwise and can insert between seats', () => {
    const state = replay([created, seat('a', 0), seat('b', 1), seat('c', 2), seat('t', 1)]);
    expect(state.seating).toEqual(['a', 't', 'b', 'c']);
    expect(state.players.t?.name).toBe('T');
  });

  it('moves a player to another seat', () => {
    const state = replay([
      created,
      seat('a', 0),
      seat('b', 1),
      seat('c', 2),
      { type: 'PlayerMoved', playerId: 'a', seatIndex: 2 },
    ]);
    expect(state.seating).toEqual(['b', 'c', 'a']);
  });

  it('the Drunk believes they are a different Townsfolk', () => {
    const state = replay([
      created,
      seat('a', 0),
      { type: 'CharacterAssigned', playerId: 'a', characterId: 'drunk' },
      { type: 'DrunkCharacterChosen', playerId: 'a', believedCharacterId: 'chef' },
    ]);
    expect(state.players.a).toMatchObject({ characterId: 'drunk', believedCharacterId: 'chef' });
  });

  it('reassigning a Drunk to a normal character resets what they believe', () => {
    const state = replay([
      created,
      seat('a', 0),
      { type: 'CharacterAssigned', playerId: 'a', characterId: 'drunk' },
      { type: 'DrunkCharacterChosen', playerId: 'a', believedCharacterId: 'chef' },
      { type: 'CharacterAssigned', playerId: 'a', characterId: 'monk' },
    ]);
    expect(state.players.a).toMatchObject({ characterId: 'monk', believedCharacterId: 'monk' });
  });

  it('only the Drunk can have a believed character', () => {
    expect(() =>
      replay([
        created,
        seat('a', 0),
        { type: 'CharacterAssigned', playerId: 'a', characterId: 'monk' },
        { type: 'DrunkCharacterChosen', playerId: 'a', believedCharacterId: 'chef' },
      ]),
    ).toThrow(InvalidEventError);
  });

  it('removing a player clears references to them', () => {
    const state = replay([
      created,
      seat('a', 0),
      seat('b', 1),
      { type: 'RedHerringSet', playerId: 'b' },
      {
        type: 'StartingInfoSet',
        characterId: 'washerwoman',
        shownCharacterId: 'chef',
        playerIds: ['a', 'b'],
      },
      { type: 'PlayerRemoved', playerId: 'b' },
    ]);
    expect(state.seating).toEqual(['a']);
    expect(state.redHerringId).toBeNull();
    expect(state.startingInfo.washerwoman?.playerIds).toEqual(['a']);
  });

  it('never mutates the previous state', () => {
    const before = replay([created, seat('a', 0)]);
    const snapshot = structuredClone(before);
    applyEvent(before, { type: 'PlayerRenamed', playerId: 'a', name: 'Zoe' });
    expect(before).toEqual(snapshot);
  });

  it('rejects logs that are out of order or reference unknown players', () => {
    expect(() => replay([seat('a', 0)])).toThrow(InvalidEventError);
    expect(() => replay([created, created])).toThrow(InvalidEventError);
    expect(() => replay([created, { type: 'PlayerRenamed', playerId: 'x', name: 'X' }])).toThrow(
      InvalidEventError,
    );
  });
});
