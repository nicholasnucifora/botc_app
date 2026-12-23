import { CHARACTERS } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import { alignmentOf, seatedPlayers } from '../selectors/players';
import { gameScript } from '../setup/bootlegger';

export const extras = CHARACTERS.filter((c) => c.team === 'fabled' || c.team === 'loric');

// Exercise the journey through a game with each extra present. Dedicated scenarios
// cover individual abilities, including the optional choices a random game won't make.
export function options(s: GameState, id: string): GameEvent[] {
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
