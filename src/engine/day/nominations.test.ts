import { describe, expect, it } from 'vitest';
import { getScript } from '../../data/scripts';
import { nightBehaviour } from '../characters/registry';
import { jugglerGuessesFor } from '../characters/snv/juggler';
import { gameRecap } from '../history/recap';
import type { GameEvent, LoggedEvent } from '../model/events';
import type { GameState } from '../model/state';
import { nightContext } from '../night/brief';
import { apply, buildGame, until, type SeatSpec } from '../testing/builders';
import { noteText } from './note';
import {
  canBeNominated,
  canNominate,
  canVote,
  ghostVoteUsed,
  nominationsOn,
  theBlock,
} from './nominations';

/* Evil: Cat (Witch), Dan (No Dashii, poisoning Eve and Fin). Clockwise. */
const SEATS: SeatSpec[] = [
  ['Ann', 'flowergirl'],
  ['Ben', 'towncrier'],
  ['Eve', 'savant'],
  ['Cat', 'witch'],
  ['Dan', 'nodashii'],
  ['Fin', 'juggler'],
  ['Gus', 'barista', 'good'],
];
const game = (...extra: GameEvent[]) =>
  buildGame(SEATS, [...until({ kind: 'day', day: 1 }), ...extra], 'sects-and-violets');

const nominate = (nominationId: string, nominatorId: string, nomineeId: string): GameEvent => ({
  type: 'NominationMade',
  nominationId,
  nominatorId,
  nomineeId,
});
const vote = (nominationId: string, voterId: string, voted = true): GameEvent => ({
  type: 'VoteRecorded',
  nominationId,
  voterId,
  voted,
});

/** What the Storyteller is told, and the true answer, when this character wakes that night. */
function atNight(state: GameState, actorId: string, characterId: string) {
  const night = apply(state, { type: 'NightStarted', night: 2 });
  const behaviour = nightBehaviour(characterId, 2)!;
  const ctx = nightContext(night, 2, night.players[actorId]!, () => 'id');
  if (behaviour.kind !== 'yesno') throw new Error('not a yes/no');
  return { notices: behaviour.notices?.(ctx) ?? [], truth: behaviour.answer(ctx).truth };
}

describe('Town Crier: a Minion nominated', () => {
  it('works out from who nominated', () => {
    expect(game(nominate('a', 'eve', 'ben')).dayFlags[1]?.minionNominated).toBe(false);
    expect(game(nominate('a', 'cat', 'ben')).dayFlags[1]?.minionNominated).toBe(true);
    // A Demon isn't a Minion.
    expect(game(nominate('a', 'dan', 'ben')).dayFlags[1]?.minionNominated).toBe(false);
  });

  it('counts the character they are at the time, whatever their alignment ⚠', () => {
    const goodWitch = game({
      type: 'CharacterChanged',
      playerId: 'eve',
      characterId: 'cerenovus',
      cause: 'pithag',
    });
    expect(apply(goodWitch, nominate('a', 'eve', 'ben')).dayFlags[1]?.minionNominated).toBe(true);
    const evilTownsfolk = game({
      type: 'CharacterChanged',
      playerId: 'cat',
      characterId: 'sage',
      cause: 'pithag',
    });
    expect(apply(evilTownsfolk, nominate('a', 'cat', 'ben')).dayFlags[1]?.minionNominated).toBe(
      false,
    );
  });

  it('tells the Storyteller who did it that night', () => {
    const { notices, truth } = atNight(game(nominate('a', 'cat', 'ben')), 'ben', 'towncrier');
    expect(truth).toBe(true);
    expect(notices[0]?.text).toBe('A Minion nominated today, as you recorded: Cat.');
    expect(notices[0]?.tone).toBe('info');
  });

  it('says so if nominations were recorded and no Minion nominated', () => {
    const { notices, truth } = atNight(game(nominate('a', 'eve', 'ben')), 'ben', 'towncrier');
    expect(truth).toBe(false);
    expect(notices[0]?.text).toBe('You recorded 1 nomination: no Minion among them.');
    expect(notices[0]?.tone).toBe('info');
  });

  it("warns if nothing was recorded: there might have been something it doesn't know about", () => {
    const { notices, truth } = atNight(game(), 'ben', 'towncrier');
    expect(truth).toBe(false);
    expect(notices[0]?.tone).toBe('warning');
    expect(notices[0]?.text).toContain('Nothing was recorded');
  });

  it('goes by the mark if it was marked by hand', () => {
    const { notices, truth } = atNight(
      game({ type: 'DayFlagSet', flag: 'minionNominated', value: true }),
      'ben',
      'towncrier',
    );
    expect(truth).toBe(true);
    expect(notices[0]?.text).toContain('You marked');
  });

  it('forgets a nomination recorded by mistake', () => {
    const state = game(nominate('a', 'cat', 'ben'), nominate('b', 'eve', 'ann'), {
      type: 'NominationRemoved',
      nominationId: 'a',
    });
    expect(state.dayFlags[1]?.minionNominated).toBe(false);
    expect(nominationsOn(state, 1).map((n) => n.id)).toEqual(['b']);
  });

  it('keeps it if another Minion nominated too', () => {
    const seats = SEATS.map((s): SeatSpec => (s[0] === 'Eve' ? ['Eve', 'cerenovus'] : s));
    const state = buildGame(
      seats,
      [
        ...until({ kind: 'day', day: 1 }),
        nominate('a', 'cat', 'ben'),
        nominate('b', 'eve', 'ann'),
        { type: 'NominationRemoved', nominationId: 'a' },
      ],
      'sects-and-violets',
    );
    expect(state.dayFlags[1]?.minionNominated).toBe(true);
  });
});

describe('Flowergirl: a Demon voted', () => {
  it('works out from who voted', () => {
    const state = game(nominate('a', 'eve', 'ben'), vote('a', 'ann'));
    expect(state.dayFlags[1]?.demonVoted).toBe(false);
    expect(apply(state, vote('a', 'dan')).dayFlags[1]?.demonVoted).toBe(true);
  });

  it('even if the nominee is not executed, on any nomination of the day', () => {
    const state = game(
      nominate('a', 'eve', 'ben'),
      vote('a', 'ann'),
      nominate('b', 'ann', 'eve'),
      vote('b', 'dan'),
      nominate('c', 'fin', 'ann'),
    );
    expect(state.dayFlags[1]?.demonVoted).toBe(true);
    expect(atNight(state, 'ann', 'flowergirl').truth).toBe(true);
  });

  it('a dead Demon voting counts ⚠', () => {
    const state = game(
      { type: 'PlayerDied', playerId: 'dan', cause: 'other' },
      nominate('a', 'eve', 'ben'),
      vote('a', 'dan'),
    );
    expect(state.dayFlags[1]?.demonVoted).toBe(true);
  });

  it('goes by who the Demon was when they voted, even if it changes before she wakes ⚠', () => {
    const state = apply(
      game(nominate('a', 'eve', 'ben'), vote('a', 'dan')),
      { type: 'NightStarted', night: 2 },
      {
        type: 'CharacterChanged',
        playerId: 'dan',
        characterId: 'snakecharmer',
        cause: 'snakecharmer',
        alignment: 'good',
      },
      {
        type: 'CharacterChanged',
        playerId: 'eve',
        characterId: 'nodashii',
        cause: 'snakecharmer',
        alignment: 'evil',
      },
    );
    const behaviour = nightBehaviour('flowergirl', 2)!;
    if (behaviour.kind !== 'yesno') throw new Error('not a yes/no');
    expect(behaviour.answer(nightContext(state, 2, state.players.ann!, () => 'id')).truth).toBe(
      true,
    );
  });

  it('is taken back with the vote, unless another Demon voted', () => {
    const state = game(nominate('a', 'eve', 'ben'), vote('a', 'dan'), vote('a', 'dan', false));
    expect(state.dayFlags[1]?.demonVoted).toBe(false);
    expect(nominationsOn(state, 1)[0]?.voterIds).toEqual([]);
    const twoNominations = game(
      nominate('a', 'eve', 'ben'),
      vote('a', 'dan'),
      nominate('b', 'ben', 'ann'),
      vote('b', 'dan'),
      vote('a', 'dan', false),
    );
    expect(twoNominations.dayFlags[1]?.demonVoted).toBe(true);
  });

  it('leaves a mark made by hand alone when others vote', () => {
    const state = game(
      { type: 'DayFlagSet', flag: 'demonVoted', value: true },
      nominate('a', 'eve', 'ben'),
      vote('a', 'ann'),
      vote('a', 'ann', false),
    );
    expect(state.dayFlags[1]?.demonVoted).toBe(true);
  });

  it('warns about nominations with no votes recorded', () => {
    const { notices } = atNight(
      game(nominate('a', 'eve', 'ben'), vote('a', 'ann'), nominate('b', 'fin', 'ann')),
      'ann',
      'flowergirl',
    );
    expect(notices[0]?.tone).toBe('warning');
    expect(notices[0]?.text).toContain("no votes on Fin's nomination of Ann");
  });

  it('is sure when votes are recorded on all of them', () => {
    const { notices } = atNight(
      game(nominate('a', 'eve', 'ben'), vote('a', 'ann')),
      'ann',
      'flowergirl',
    );
    expect(notices[0]).toEqual({
      tone: 'info',
      text: 'You recorded 1 nomination: no Demon among the votes.',
    });
  });

  it('names who voted', () => {
    const { notices } = atNight(
      game(nominate('a', 'eve', 'ben'), vote('a', 'dan')),
      'ann',
      'flowergirl',
    );
    expect(notices[0]?.text).toBe('A Demon voted today, as you recorded: Dan.');
  });

  it('warns if it was unmarked by hand when the votes say otherwise', () => {
    const { notices, truth } = atNight(
      game(nominate('a', 'eve', 'ben'), vote('a', 'dan'), {
        type: 'DayFlagSet',
        flag: 'demonVoted',
        value: false,
      }),
      'ann',
      'flowergirl',
    );
    expect(truth).toBe(false);
    expect(notices[0]?.tone).toBe('warning');
  });

  it('the Vortox still makes the answer false, on the same information', () => {
    const seats = SEATS.map((s): SeatSpec => (s[0] === 'Dan' ? ['Dan', 'vortox'] : s));
    const state = buildGame(
      seats,
      [...until({ kind: 'day', day: 1 }), nominate('a', 'eve', 'ben'), vote('a', 'dan')],
      'sects-and-violets',
    );
    const night = apply(state, { type: 'NightStarted', night: 2 });
    const behaviour = nightBehaviour('flowergirl', 2)!;
    if (behaviour.kind !== 'yesno') throw new Error('not a yes/no');
    const answer = behaviour.answer(nightContext(night, 2, night.players.ann!, () => 'id'));
    expect(answer.truth).toBe(null);
    expect(answer.reference).toBe(true);
    expect(answer.avoid).toEqual([true]);
  });
});

describe('Who can nominate and vote', () => {
  it('the living nominate once a day', () => {
    const state = game(
      { type: 'PlayerDied', playerId: 'eve', cause: 'other' },
      nominate('a', 'ann', 'ben'),
    );
    expect(canNominate(state, 'ann', 1)).toBe(false);
    expect(canNominate(state, 'ben', 1)).toBe(true);
    expect(canNominate(state, 'eve', 1)).toBe(false);
  });

  it('the Butcher may nominate again after the first execution', () => {
    const seats = SEATS.map((s): SeatSpec => (s[0] === 'Gus' ? ['Gus', 'butcher', 'good'] : s));
    const start = buildGame(
      seats,
      [...until({ kind: 'day', day: 1 }), nominate('a', 'gus', 'ben')],
      'sects-and-violets',
    );
    expect(canNominate(start, 'gus', 1)).toBe(false);
    const after = apply(start, { type: 'Executed', playerId: 'ben' });
    expect(canNominate(after, 'gus', 1)).toBe(true);
    expect(canNominate(apply(after, nominate('b', 'gus', 'ann')), 'gus', 1)).toBe(false);
  });

  it('gives just the Butcher one fresh vote, even for a previous nominee', () => {
    const seats = SEATS.map((s): SeatSpec => (s[0] === 'Gus' ? ['Gus', 'butcher', 'good'] : s));
    const first = buildGame(
      seats,
      [
        ...until({ kind: 'day', day: 1 }),
        { type: 'NominationsOpened' },
        nominate('a', 'ann', 'eve'),
        nominate('b', 'ben', 'cat'),
        ...['ann', 'ben', 'cat', 'dan', 'eve'].map((id) => vote('b', id)),
        { type: 'Executed', playerId: 'cat' },
      ],
      'sects-and-violets',
    );
    expect(canNominate(first, 'dan', 1)).toBe(false);
    expect(canNominate(first, 'gus', 1)).toBe(true);
    expect(canBeNominated(first, 'eve', 1)).toBe(true);
    expect(canBeNominated(first, 'gus', 1)).toBe(false);
    expect(theBlock(first, 1)).toBeNull();
    const extra = apply(first, nominate('c', 'gus', 'eve'), vote('c', 'ann'), vote('c', 'ben'));
    expect(canNominate(extra, 'gus', 1)).toBe(false);
    expect(theBlock(extra, 1)).toBeNull();
    expect(theBlock(apply(extra, vote('c', 'eve')), 1)).toEqual({ nomineeId: 'eve', votes: 3 });
    expect(
      canNominate(apply(extra, { type: 'NominationRemoved', nominationId: 'c' }), 'gus', 1),
    ).toBe(true);
  });

  it('anyone but a Traveller can be nominated, once a day, dead or alive', () => {
    const state = game(
      { type: 'PlayerDied', playerId: 'eve', cause: 'other' },
      nominate('a', 'ann', 'ben'),
    );
    expect(canBeNominated(state, 'ben', 1)).toBe(false);
    expect(canBeNominated(state, 'eve', 1)).toBe(true);
    expect(canBeNominated(state, 'gus', 1)).toBe(false);
  });

  it('a new day starts afresh', () => {
    const state = apply(
      game(nominate('a', 'ann', 'ben')),
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
    );
    expect(canNominate(state, 'ann', 2)).toBe(true);
    expect(canBeNominated(state, 'ben', 2)).toBe(true);
    expect(state.dayFlags[2]).toBeUndefined();
  });

  it('a dead player votes once more in the game, and can take it back straight away', () => {
    const dead = game(
      { type: 'PlayerDied', playerId: 'eve', cause: 'other' },
      nominate('a', 'ann', 'ben'),
    );
    const nomination = (state: GameState, id: string) =>
      state.nominations.find((n) => n.id === id)!;
    expect(ghostVoteUsed(dead, 'eve')).toBe(false);
    expect(canVote(dead, nomination(dead, 'a'), 'eve')).toBe(true);

    const voted = apply(dead, vote('a', 'eve'), nominate('b', 'ben', 'ann'));
    expect(ghostVoteUsed(voted, 'eve')).toBe(true);
    // Their vote is there to take back on the first, and gone on the second.
    expect(canVote(voted, nomination(voted, 'a'), 'eve')).toBe(true);
    expect(canVote(voted, nomination(voted, 'b'), 'eve')).toBe(false);
    // The living can always vote.
    expect(canVote(voted, nomination(voted, 'b'), 'ann')).toBe(true);

    const takenBack = apply(voted, vote('a', 'eve', false));
    expect(ghostVoteUsed(takenBack, 'eve')).toBe(false);
    expect(canVote(takenBack, nomination(takenBack, 'b'), 'eve')).toBe(true);
  });

  it('a vote given before dying is not a ghost vote', () => {
    const state = game(nominate('a', 'ann', 'ben'), vote('a', 'eve'), {
      type: 'PlayerDied',
      playerId: 'eve',
      cause: 'other',
    });
    expect(ghostVoteUsed(state, 'eve')).toBe(false);
  });
});

describe('On the block', () => {
  // 7 alive: 4 votes needed.
  const votes = (id: string, ...who: string[]) => who.map((w) => vote(id, w));

  it('needs enough votes', () => {
    const state = game(nominate('a', 'ann', 'ben'), ...votes('a', 'ann', 'ben', 'cat'));
    expect(state.nominations[0]?.votesNeeded).toBe(4);
    expect(theBlock(state, 1)).toBeNull();
    expect(theBlock(apply(state, vote('a', 'dan')), 1)).toEqual({ nomineeId: 'ben', votes: 4 });
  });

  it('more replaces them, the same ties, and more again breaks the tie', () => {
    const first = game(nominate('a', 'ann', 'ben'), ...votes('a', 'ann', 'ben', 'cat', 'dan'));
    const tied = apply(
      first,
      nominate('b', 'ben', 'cat'),
      ...votes('b', 'ann', 'ben', 'cat', 'dan'),
    );
    expect(theBlock(tied, 1)).toEqual({ nomineeId: null, votes: 4 });
    const replaced = apply(
      tied,
      nominate('c', 'cat', 'dan'),
      ...votes('c', 'ann', 'ben', 'cat', 'dan', 'eve'),
    );
    expect(theBlock(replaced, 1)).toEqual({ nomineeId: 'dan', votes: 5 });
  });

  it('goes by who is alive when they vote: a cursed nominator has died by then', () => {
    const state = game(
      nominate('a', 'ann', 'ben'),
      {
        type: 'PlayerDied',
        playerId: 'ann',
        cause: 'witch',
      },
      {
        type: 'PlayerDied',
        playerId: 'fin',
        cause: 'other',
      },
      ...votes('a', 'ben', 'cat', 'dan'),
    );
    expect(state.nominations[0]?.votesNeeded).toBe(3);
    expect(theBlock(state, 1)).toEqual({ nomineeId: 'ben', votes: 3 });
  });

  it('uses the votes needed at the time, when someone dies later', () => {
    const state = game(
      nominate('a', 'ann', 'ben'),
      ...votes('a', 'ann', 'ben', 'cat'),
      {
        type: 'PlayerDied',
        playerId: 'eve',
        cause: 'other',
      },
      {
        type: 'PlayerDied',
        playerId: 'fin',
        cause: 'other',
      },
    );
    expect(theBlock(state, 1)).toBeNull();
    expect(apply(state, nominate('b', 'ben', 'cat')).nominations[1]?.votesNeeded).toBe(3);
  });
});

describe('Juggler guesses', () => {
  const guess = (jugglerId: string, ...pairs: Array<[string, string]>): GameEvent => ({
    type: 'JugglerGuessed',
    jugglerId,
    guesses: pairs.map(([playerId, characterId]) => ({ playerId, characterId })),
  });
  const SEATS2: SeatSpec[] = [
    ['Ann', 'flowergirl'],
    ['Ben', 'pithag'],
    ['Cat', 'witch'],
    ['Dan', 'nodashii'],
    ['Fin', 'juggler'],
  ];
  const juggling = (...extra: GameEvent[]) =>
    buildGame(SEATS2, [...until({ kind: 'day', day: 1 }), ...extra], 'sects-and-violets');

  it('can name the same player or character twice, as on the wiki ⚠', () => {
    // Like the page: one player guessed as 2 characters, another as one of those. They learn 1.
    const state = juggling(guess('fin', ['ben', 'pithag'], ['ben', 'witch'], ['ann', 'pithag']));
    const record = jugglerGuessesFor(state, 'fin', 1);
    expect(record?.guesses).toHaveLength(3);
    expect(record?.correct).toBe(1);
  });

  it('the latest list for the day replaces the last, so each guess can save as it is made', () => {
    const state = juggling(
      guess('fin', ['ben', 'pithag']),
      guess('fin', ['ben', 'pithag'], ['cat', 'witch']),
    );
    expect(state.jugglerGuesses).toHaveLength(1);
    expect(jugglerGuessesFor(state, 'fin', 1)?.correct).toBe(2);
  });

  it('a fake-out (someone bluffing it) comes to nothing, even if they become the Juggler ⚠', () => {
    const state = juggling(guess('ann', ['ben', 'pithag']));
    expect(state.jugglerGuesses[0]?.real).toBe(false);
    expect(jugglerGuessesFor(state, 'ann', 1)).toBeUndefined();
    const nowJuggler = apply(state, {
      type: 'CharacterChanged',
      playerId: 'ann',
      characterId: 'juggler',
      cause: 'pithag',
    });
    expect(jugglerGuessesFor(nowJuggler, 'ann', 1)).toBeUndefined();
  });

  it('only their first day counts ⚠', () => {
    const later = (extra: GameEvent[] = []) =>
      apply(
        juggling(),
        { type: 'NightStarted', night: 2 },
        ...extra,
        { type: 'DawnReached', night: 2 },
        guess('fin', ['ben', 'pithag']),
      );
    expect(later().jugglerGuesses[0]?.real).toBe(false);
    // Made a Juggler by the Pit-Hag last night: today is their first day.
    const made = apply(
      juggling(),
      { type: 'NightStarted', night: 2 },
      { type: 'CharacterChanged', playerId: 'ann', characterId: 'juggler', cause: 'pithag' },
      { type: 'DawnReached', night: 2 },
      guess('ann', ['ben', 'pithag']),
    );
    expect(made.jugglerGuesses[0]?.real).toBe(true);
    expect(jugglerGuessesFor(made, 'ann', 2)?.correct).toBe(1);
  });

  it('a dead player can not juggle', () => {
    const state = juggling(
      { type: 'PlayerDied', playerId: 'fin', cause: 'other' },
      guess('fin', ['ben', 'pithag']),
    );
    expect(state.jugglerGuesses[0]?.real).toBe(false);
  });

  it('all guesses taken back means they do not wake', () => {
    const state = juggling(guess('fin', ['ben', 'pithag']), guess('fin'));
    expect(jugglerGuessesFor(state, 'fin', 1)).toBeUndefined();
  });
});

describe('The Savant visit is kept', () => {
  it('with what was true, one visit a day', () => {
    const told = (...statements: string[]): GameEvent => ({
      type: 'SavantTold',
      savantId: 'eve',
      statements,
      truths: [true, false],
    });
    const state = game(told('a', 'b'), told('c', 'd'));
    expect(state.savantVisits).toEqual([
      {
        day: 1,
        savantId: 'eve',
        statements: [
          { text: 'c', truth: true },
          { text: 'd', truth: false },
        ],
      },
    ]);
  });

  it('old games, saved without what was true, still load', () => {
    const state = game({ type: 'SavantTold', savantId: 'eve', statements: ['a', 'b'] });
    expect(state.savantVisits[0]?.statements[0]).toEqual({ text: 'a', truth: null });
  });
});

describe('The recap of a day', () => {
  const log = (events: GameEvent[]): LoggedEvent[] =>
    events.map((event, i) => ({ seq: i + 1, action: i + 1, at: '2026-11-05T00:00:00Z', event }));

  it('tells nominations, Savant visits and Juggler guesses once the day is over', () => {
    const events: GameEvent[] = [
      { type: 'GameCreated', gameId: 'test', scriptId: 'sects-and-violets' },
      ...SEATS.flatMap(([name, characterId, side], seatIndex): GameEvent[] => [
        { type: 'PlayerSeated', playerId: name.toLowerCase(), name, seatIndex },
        { type: 'CharacterAssigned', playerId: name.toLowerCase(), characterId },
        ...(side === 'good'
          ? [
              {
                type: 'TravellerAlignmentSet',
                playerId: name.toLowerCase(),
                alignment: 'good',
              } as GameEvent,
            ]
          : []),
      ]),
      ...until({ kind: 'day', day: 1 }),
      nominate('a', 'cat', 'ben'),
      vote('a', 'dan'),
      {
        type: 'SavantTold',
        savantId: 'eve',
        statements: ['So true.', 'So false.'],
        truths: [true, false],
      },
      {
        type: 'JugglerGuessed',
        jugglerId: 'fin',
        guesses: [{ playerId: 'cat', characterId: 'witch' }],
      },
      {
        type: 'JugglerGuessed',
        jugglerId: 'ann',
        guesses: [{ playerId: 'dan', characterId: 'sage' }],
      },
      { type: 'ArtistAnswered', artistId: 'ann', answer: 'unknown' },
      { type: 'NightStarted', night: 2 },
    ];
    const recap = gameRecap(log(events), getScript('sects-and-violets'));
    /** What each beat with this title says, line by line. */
    const told = (title: string) =>
      recap
        .filter((e) => e.title === title)
        .map((e) => e.lines.map((line) => noteText(line, e.state)));
    expect(told('Nominations')).toEqual([['Cat nominated Ben: 1 vote']]);
    expect(recap.find((e) => e.title === 'Nominations')?.phase).toEqual({ kind: 'day', day: 1 });
    expect(told('Savant')).toEqual([['Eve was told:', 'True: So true.', 'False: So false.']]);
    expect(told('Juggler')).toEqual([
      ['Fin guessed 1 of 1 right:', 'Cat as the Witch: right'],
      // A fake-out: they weren't really the Juggler.
      ['Ann pretended to be the Juggler:', 'Dan as the Sage: wrong'],
    ]);
    // Older games note the answer.
    expect(told('Artist')).toEqual([["Ann asked a question: I don't know"]]);
  });

  it('tells them even if the game ended during the day', () => {
    const state = game(nominate('a', 'cat', 'ben'));
    expect(state.nominations).toHaveLength(1);
    const events: GameEvent[] = [
      { type: 'GameCreated', gameId: 'test', scriptId: 'sects-and-violets' },
      { type: 'PlayerSeated', playerId: 'ann', name: 'Ann', seatIndex: 0 },
      { type: 'CharacterAssigned', playerId: 'ann', characterId: 'flowergirl' },
      { type: 'PlayerSeated', playerId: 'cat', name: 'Cat', seatIndex: 1 },
      { type: 'CharacterAssigned', playerId: 'cat', characterId: 'witch' },
      ...until({ kind: 'day', day: 1 }),
      nominate('a', 'cat', 'ann'),
      { type: 'GameEnded', winner: 'evil', reason: 'Just because.' },
    ];
    const recap = gameRecap(log(events), getScript('sects-and-violets'));
    expect(recap.map((e) => e.title)).toEqual(expect.arrayContaining(['Nominations', 'Game over']));
  });
});
