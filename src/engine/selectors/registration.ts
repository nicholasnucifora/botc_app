import { getCharacter } from '../../data/characters';
import { characterModule } from '../characters/registry';
import type { PlayerState } from '../model/state';
import type { CharacterId } from '../model/types';

/**
 * How a player counts for an ability that detects characters.
 * - `yes`: they truly are that character.
 * - `maybe`: they might register as it (Spy, Recluse). The Storyteller decides.
 * - `no`: they can't.
 *
 * The Drunk is the Drunk (an Outsider) to every ability, never their believed Townsfolk.
 */
export type Registration = 'yes' | 'maybe' | 'no';

export function registersAs(player: PlayerState, characterId: CharacterId): Registration {
  if (!player.characterId) return 'no';
  if (player.characterId === characterId) return 'yes';
  const register = characterModule(player.characterId).mightRegisterAs;
  return register?.(getCharacter(characterId)) ? 'maybe' : 'no';
}
