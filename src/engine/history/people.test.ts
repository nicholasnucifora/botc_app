import { describe, expect, it } from 'vitest';
import { BAD_MOON_RISING, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../../data/scripts';
import { noteText } from '../day/note';
import type { GameEvent, LoggedEvent } from '../model/events';
import type { PersonRef } from '../model/state';
import { participants } from '../selectors/players';
import { replay } from '../reducer';
import { randomGame } from '../testing/randomGame';
import { seatEvents, type SeatSpec } from '../testing/builders';
import { BAG_MAKER, placesIn, STORYTELLER, SECOND_STORYTELLER, withPeople } from './people';
import { gameRecap } from './recap';
import { playedGame } from './stats';

const logged = (events: readonly GameEvent[]): LoggedEvent[] =>
  events.map((event, i) => ({ seq: i + 1, action: i + 1, at: '2026-12-14T08:00:00.000Z', event }));
const eventsOf = (log: readonly LoggedEvent[]) => log.map((l) => l.event);
const stateOf = (log: readonly LoggedEvent[]) => replay(eventsOf(log));
const person = (name: string, rosterId: string | null = `id-${name}`): PersonRef => ({
  name,
  rosterId,
});
const found = (people: Record<string, PersonRef>) => new Map(Object.entries(people));

/** Everyone seated from the players list of the host it was started with. */
const seated = (specs: readonly SeatSpec[]): GameEvent[] =>
  seatEvents(specs).map((event) =>
    event.type === 'PlayerSeated' ? { ...event, rosterId: `old-${event.playerId}` } : event,
  );

it('moves both Knaves by identity even after a private switch', () => {
  const log = logged([
    ...seatEvents([['Dom', 'imp']]),
    { type: 'StorytellerSet', ...person('Steve') },
    { type: 'StorytellerCharacterAdded', characterId: 'knaves' },
    { type: 'KnavesSet', ...person('Alex'), liar: 'second' },
    { type: 'NightStarted', night: 1 },
    { type: 'KnavesSwitched' },
  ]);
  expect(placesIn(stateOf(log)).map((p) => p.key)).toEqual([
    'dom',
    STORYTELLER,
    SECOND_STORYTELLER,
  ]);
  const next = stateOf(
    withPeople(
      log,
      found({ [STORYTELLER]: person('Steven'), [SECOND_STORYTELLER]: person('Alexandra') }),
    ),
  );
  expect(next.storyteller).toEqual(person('Steven'));
  expect(next.knaves).toEqual({ second: person('Alexandra'), liar: 'first', switchedAt: 1 });
});

const TABLE: SeatSpec[] = [
  ['Dom', 'imp'],
  ['Nick', 'chef'],
  ['Michael', 'saint'],
];

describe('who a game notes', () => {
  it('keeps Angel protection and notes with people when a game moves', () => {
    const log = logged([
      ...seated(TABLE),
      { type: 'StorytellerCharacterAdded', characterId: 'angel' },
      { type: 'AngelProtectionSet', playerIds: ['nick'] },
      { type: 'NightStarted', night: 1 },
      { type: 'PlayerDied', playerId: 'nick', cause: 'demon' },
      {
        type: 'AngelConsequenceSet',
        deathIndex: 0,
        reminder: { playerId: 'dom', note: 'Dom attacked Nick', when: 'night' },
      },
      { type: 'GameEnded', winner: 'evil', reason: 'Over' },
    ]);
    const moved = stateOf(withPeople(log, found({ dom: person('Dominic'), nick: person('Nico') })));
    expect(moved.angelProtected).toEqual(['nick']);
    expect(moved.deaths[0]?.angel).toMatchObject({
      playerId: 'dom',
      note: 'Dominic attacked Nico',
    });
  });
  it('keeps an MVP with the same player when the game is moved and renamed', () => {
    const log = logged([
      ...seated(TABLE),
      { type: 'NightStarted', night: 1 },
      { type: 'GameEnded', winner: 'good', reason: 'Over' },
      { type: 'MvpSet', playerId: 'nick' },
    ]);
    const moved = withPeople(log, found({ nick: person('Nicholas') }));
    const review = gameRecap(moved, TROUBLE_BREWING);
    expect(review.at(-1)?.kind).toBe('over');
    const state = review.at(-1)!.state;
    expect(state.players[state.mvpId!]!.name).toBe('Nicholas');
    const stats = playedGame({ id: 'g', events: eventsOf(moved), endedAt: 0, duration: 0 });
    expect(stats?.players.filter((p) => p.mvp)).toMatchObject([
      { name: 'Nicholas', rosterId: 'id-Nicholas' },
    ]);
  });
  it('is the players in seat order, then the Storyteller and whoever made the bag', () => {
    const state = replay([
      ...seated(TABLE),
      { type: 'StorytellerSet', rosterId: 'old-josh', name: 'Josh' },
      { type: 'PreparedBagChosen', bagId: 'b', preparedBy: 'old-sam', preparedByName: 'Sam' },
    ]);
    expect(placesIn(state)).toEqual([
      { key: 'dom', person: person('Dom', 'old-dom') },
      { key: 'nick', person: person('Nick', 'old-nick') },
      { key: 'michael', person: person('Michael', 'old-michael') },
      { key: STORYTELLER, person: person('Josh', 'old-josh') },
      { key: BAG_MAKER, person: person('Sam', 'old-sam') },
    ]);
  });

  it("only has someone once: a Storyteller or player who made the bag isn't there again", () => {
    const bagBy = (rosterId: string, name: string) =>
      placesIn(
        replay([
          ...seated(TABLE),
          { type: 'StorytellerSet', rosterId: 'old-josh', name: 'Josh' },
          { type: 'PreparedBagChosen', bagId: 'b', preparedBy: rosterId, preparedByName: name },
        ]),
      ).map((p) => p.key);
    expect(bagBy('old-josh', 'Josh')).not.toContain(BAG_MAKER);
    expect(bagBy('old-nick', 'Nick')).not.toContain(BAG_MAKER);
    // Another Nick, though, isn't the one who played.
    expect(bagBy('old-nick-2', 'Nick')).toContain(BAG_MAKER);
  });

  it('only asks once about a Storyteller who was given a seat as well', () => {
    const log = logged([
      ...seated(TABLE),
      { type: 'StorytellerSet', rosterId: 'old-nick', name: 'Nick' },
    ]);
    expect(placesIn(stateOf(log)).map((p) => p.key)).toEqual(['dom', 'nick', 'michael']);
    const moved = stateOf(withPeople(log, found({ nick: person('Nicholas') })));
    expect(moved.storyteller).toEqual(person('Nicholas'));
    expect(moved.players.nick).toMatchObject(person('Nicholas'));
  });

  it('leaves out what older games never noted', () => {
    expect(placesIn(replay(seatEvents(TABLE))).map((p) => p.person)).toEqual([
      person('Dom', null),
      person('Nick', null),
      person('Michael', null),
    ]);
  });
});

describe("a game's people swapped for others", () => {
  const michaelKid = found({
    dom: person('Dom'),
    nick: person('Nicholas'),
    michael: person('Michael Kid'),
    [STORYTELLER]: person('Joshua'),
  });

  it('everyone is who they are on the other list, and nothing else changes', () => {
    const log = logged([
      ...seated(TABLE),
      { type: 'StorytellerSet', rosterId: 'old-josh', name: 'Josh' },
      { type: 'PreparedBagChosen', bagId: 'b', preparedBy: 'old-josh', preparedByName: 'Josh' },
      { type: 'NightStarted', night: 1 },
      { type: 'DawnReached', night: 1 },
      { type: 'Executed', playerId: 'michael' },
    ]);
    const moved = withPeople(log, michaelKid);
    const [before, after] = [stateOf(log), stateOf(moved)];
    expect(after).toEqual({
      ...before,
      players: {
        dom: { ...before.players.dom, rosterId: 'id-Dom' },
        nick: { ...before.players.nick, name: 'Nicholas', rosterId: 'id-Nicholas' },
        michael: { ...before.players.michael, name: 'Michael Kid', rosterId: 'id-Michael Kid' },
      },
      storyteller: person('Joshua'),
      // They made the bag as well.
      preparedBagBy: person('Joshua'),
    });
    expect(moved.map(({ seq, action, at }) => ({ seq, action, at }))).toEqual(
      log.map(({ seq, action, at }) => ({ seq, action, at })),
    );
  });

  it('someone who was going to storytell, then played instead, is who they played as', () => {
    const moved = withPeople(
      logged([
        ...seated(TABLE),
        { type: 'StorytellerSet', rosterId: 'old-nick', name: 'Nick' },
        { type: 'StorytellerSet', rosterId: 'old-josh', name: 'Josh' },
      ]),
      michaelKid,
    );
    expect(moved.slice(-2).map((l) => l.event)).toEqual([
      { type: 'StorytellerSet', ...person('Nicholas') },
      { type: 'StorytellerSet', ...person('Joshua') },
    ]);
  });

  it('updates names in Zenomancer goals and clues when moving a game', () => {
    const moved = withPeople(
      logged([
        ...seated(TABLE),
        { type: 'StorytellerCharacterAdded', characterId: 'zenomancer' },
        { type: 'NightStarted', night: 1 },
        { type: 'ZenomancerGoalSet', playerId: 'nick', goal: 'Convince Michael.', given: true },
        { type: 'ZenomancerGoalAchieved', playerId: 'nick' },
        { type: 'ZenomancerCluePrepared', playerId: 'nick', clue: 'Michael is good.' },
        { type: 'ZenomancerClueGiven', playerId: 'nick', clue: 'Michael is good.' },
      ]),
      michaelKid,
    );
    expect(moved.at(-4)?.event).toMatchObject({ goal: 'Convince Michael Kid.' });
    expect(moved.at(-2)?.event).toMatchObject({ clue: 'Michael Kid is good.' });
    expect(stateOf(moved).zenomancerGoals[0]).toMatchObject({
      playerId: 'nick',
      clue: 'Michael Kid is good.',
    });
  });

  it('names written into how it ended, or what the Savant was told, are the new ones', () => {
    const moved = withPeople(
      logged([
        ...seated(TABLE),
        { type: 'NightStarted', night: 1 },
        { type: 'DawnReached', night: 1 },
        {
          type: 'SavantTold',
          savantId: 'nick',
          statements: ['Michael is good', 'Nickname is not a name, Domino neither: Dom is evil'],
        },
        { type: 'GameEnded', winner: 'evil', reason: 'Michael (the Saint) was executed.' },
      ]),
      michaelKid,
    );
    expect(moved.at(-2)!.event).toMatchObject({
      statements: ['Michael Kid is good', 'Nickname is not a name, Domino neither: Dom is evil'],
    });
    expect(moved.at(-1)!.event).toMatchObject({
      reason: 'Michael Kid (the Saint) was executed.',
    });
  });

  it('two people can swap names without getting mixed up', () => {
    const moved = withPeople(
      logged([
        ...seated(TABLE),
        { type: 'GameEnded', winner: 'good', reason: 'Nick shot Dom: the Demon is dead.' },
      ]),
      found({ dom: person('Nick'), nick: person('Dom'), michael: person('Michael') }),
    );
    expect(moved.at(-1)!.event).toMatchObject({ reason: 'Dom shot Nick: the Demon is dead.' });
  });

  it('says which seat when two of them now share a name, and not once they no longer do', () => {
    const ended = (reason: string): GameEvent => ({ type: 'GameEnded', winner: 'good', reason });
    const shared = withPeople(
      logged([...seated(TABLE), ended('Dom was executed.')]),
      found({ dom: person('Nick', 'a'), nick: person('Nick', 'b'), michael: person('Michael') }),
    );
    expect(shared.at(-1)!.event).toMatchObject({ reason: 'Nick (seat 1) was executed.' });

    const twoMias: SeatSpec[] = [
      ['Mia', 'imp'],
      ['Mia', 'chef'],
    ];
    const apart = withPeople(
      logged([...seated(twoMias), ended('Mia (seat 2) was executed.')]),
      found({ mia: person('Mia H'), 'mia-2': person('Mia K') }),
    );
    expect(apart.at(-1)!.event).toMatchObject({ reason: 'Mia K was executed.' });
  });

  it("someone taken out before it began keeps their name but isn't on the list", () => {
    const log = logged([
      ...seated(TABLE),
      { type: 'PlayerSeated', playerId: 'zoe', name: 'Zoe', rosterId: 'old-zoe', seatIndex: 3 },
      { type: 'PlayerRemoved', playerId: 'zoe' },
    ]);
    const moved = withPeople(log, michaelKid);
    expect(moved.at(-2)!.event).toMatchObject({ name: 'Zoe', rosterId: null });
    expect(JSON.stringify(moved)).not.toContain('old-');
  });
});

describe.each([TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS])(
  'random games of $name, moved',
  (script) => {
    const games = Array.from({ length: 40 }, (_, seed) => {
      const log = randomGame(script, 5 + (seed % 11), seed).map((l) =>
        l.event.type === 'PlayerSeated'
          ? { ...l, event: { ...l.event, rosterId: `old-${l.event.playerId}` } }
          : l,
      );
      const people = new Map(
        placesIn(stateOf(log)).map(({ key, person: { name } }, i) => [
          key,
          person(`${name.toUpperCase()}X`, `new-${i}`),
        ]),
      );
      return { log, people, moved: withPeople(log, people) };
    });
    const renamed = (text: string, people: ReadonlyMap<string, PersonRef>) =>
      text.replace(
        /[\p{L}\p{N}]+/gu,
        (word) =>
          [...people.values()].find(({ name }) => name === `${word.toUpperCase()}X`)?.name ?? word,
      );
    const story = (log: readonly LoggedEvent[]) =>
      gameRecap(log, script).map(({ title, lines, note, state }) =>
        [title, ...lines.map((l) => noteText(l, state)), noteText(note ?? [], state)].join(' | '),
      );

    it('have nobody left from the old list', () => {
      for (const { moved, log } of games) {
        const text = JSON.stringify(moved);
        expect(text).not.toContain('old-');
        for (const { person: was } of placesIn(stateOf(log))) {
          expect(text).not.toMatch(new RegExp(`"name":"${was.name}"|\\b${was.name}\\b(?!")`));
        }
      }
    });

    it('tell the same story, about the new people', () => {
      for (const { log, people, moved } of games) {
        expect(story(moved)).toEqual(story(log).map((line) => renamed(line, people)));
      }
    });

    it('count the same in the stats, for the new people', () => {
      const summary = (log: readonly LoggedEvent[]) =>
        playedGame({ id: 'g', events: eventsOf(log), endedAt: 0, duration: 0 })!;
      for (const { log, people, moved } of games) {
        const was = summary(log);
        const seats = participants(stateOf(log)).map((p) => p.id);
        expect(summary(moved)).toEqual({
          ...was,
          players: was.players.map((p, i) => ({ ...p, ...people.get(seats[i]!) })),
        });
      }
    });
  },
);
