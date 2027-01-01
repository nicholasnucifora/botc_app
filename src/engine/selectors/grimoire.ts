import { infoKeyFor, oneOfTwoHolders } from '../characters/tb/oneOfTwo';
import type { GameState, PlayerState } from '../model/state';
import { actsAs, isTraveller, seatedPlayers } from './players';
import { hasAbility, usesLeft } from './status';

// Read the Storyteller's actual pairs. Both seats carry the same mark, even
// when one registered differently. A zero or an unfinished choice has no pair.
export function startingPairsOn(state: GameState, player: PlayerState) {
  const players = seatedPlayers(state);
  return ['washerwoman', 'librarian', 'investigator'].flatMap((characterId) =>
    oneOfTwoHolders(players, characterId).flatMap((holder) => {
      const key = infoKeyFor(holder, characterId);
      const clue = state.startingInfo[key];
      if (
        !clue?.shownCharacterId ||
        clue.playerIds.length !== 2 ||
        !clue.playerIds.includes(player.id)
      )
        return [];
      return [{ key: 'pair:' + key, characterId, holder }];
    }),
  );
}

// Same eligibility as the day actions, also available during setup and at night.
// A spent use stays recorded on death. A returned ability can be ready again.
export function dayUseOn(state: GameState, player: PlayerState) {
  const characterId = actsAs(player);
  if (characterId !== 'slayer' && !(characterId === 'virgin' && !isTraveller(player))) return;
  const remaining = usesLeft(state, player.id, characterId);
  if (remaining && !hasAbility(state, player.id)) return;
  return { characterId, remaining };
}
