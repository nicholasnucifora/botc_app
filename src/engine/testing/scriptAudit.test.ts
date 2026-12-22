import { it, expect } from 'vitest';
import { CHARACTERS } from '../../data/characters';
import { TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING } from '../../data/scripts';
import { randomGame } from './randomGame';
import { loggedEventSchema, type GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import { replay } from '../reducer';
import { alignmentOf, seatedPlayers } from '../selectors/players';
import { gameRecap } from '../history/recap';
import { playedGame } from '../history/stats';
import { openingAnnouncements } from '../setup/announcements';
import { gameScript } from '../setup/bootlegger';

const extras = CHARACTERS.filter((c) => c.team === 'fabled' || c.team === 'loric');

// Exercise the journey through a game with each extra present. Dedicated scenarios
// cover individual abilities, including the optional choices a random game won't make.
function options(s: GameState, id: string): GameEvent[] {
  const add = (characterId: string): GameEvent => ({
    type: 'StorytellerCharacterAdded',
    characterId,
  });
  const players = seatedPlayers(s);
  const first = players.find((p) => alignmentOf(p) === 'good')!;
  const events = [add(id)];
  switch (id) {
    case 'angel':
      events.push({ type: 'AngelProtectionSet', playerIds: [first.id] });
      break;
    case 'knaves':
      events.push(
        { type: 'StorytellerSet', rosterId: null, name: 'Sam' },
        { type: 'KnavesSet', rosterId: null, name: 'Alex', liar: 'second' },
      );
      break;
    case 'revolutionary': {
      const i = players.findIndex(
        (p, i) => alignmentOf(p) === alignmentOf(players[(i + 1) % players.length]!),
      );
      events.push(
        {
          type: 'RevolutionariesPaired',
          playerIds: [players[i]!.id, players[(i + 1) % players.length]!.id],
        },
        { type: 'RevolutionaryDrawSet', draw: 'random' },
        { type: 'RevolutionaryWakeSet', together: true },
      );
      break;
    }
    case 'stormcatcher':
      events.push({ type: 'StormCatcherNamed', characterId: gameScript(s).characterIds[0]! });
      break;
    case 'djinn':
      return [
        add('bootlegger'),
        {
          type: 'BootleggerSet',
          choices: {
            rules: [],
            characterIds: ['sage', 'recluse'].filter(
              (c) => !gameScript(s).characterIds.includes(c),
            ),
          },
        },
      ];
    case 'bootlegger':
      events.push({
        type: 'BootleggerSet',
        choices: { rules: ['Everyone gets a turn to speak.'], characterIds: [] },
      });
      break;
  }
  return events;
}

for (const script of [TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING]) {
  it.each(extras)(
    script.name + ' with $name can be announced, played, reopened and reviewed',
    ({ id }) => {
      const log = randomGame(script, 9, extras.findIndex((c) => c.id === id) + 1, (s) =>
        options(s, id),
      );
      const stored = loggedEventSchema.array().parse(JSON.parse(JSON.stringify(log)));
      const events = stored.map((e) => e.event);
      const setup = replay(
        events.slice(
          0,
          events.findIndex((e) => e.type === 'NightStarted'),
        ),
      );
      expect(
        openingAnnouncements(setup, gameScript(setup)).some((a) => a.character.id === id),
      ).toBe(true);
      const state = replay(events);
      expect(state.result).not.toBeNull();
      expect(playedGame({ id, events, endedAt: 60000, duration: 60000 })).toBeTruthy();
      const review = gameRecap(stored, script);
      expect(review.at(-1)).toMatchObject({ kind: 'over', winner: state.result?.winner });
    },
  );
}
