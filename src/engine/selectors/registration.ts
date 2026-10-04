import { getCharacter } from '../../data/characters';
import { characterModule } from '../characters/registry';
import type { GameState, PlayerState } from '../model/state';
import type { Alignment, CharacterId } from '../model/types';
import { alignmentOf } from './players';
import { abilityWorks } from './status';

/**
 * How a player counts for an ability that detects characters.
 * - `yes`: they truly are that character.
 * - `maybe`: they might register as it (Spy, Recluse). The Storyteller decides.
 * - `no`: they can't.
 *
 * The Drunk is the Drunk (an Outsider) to every ability, never their believed Townsfolk.
 * Misregistration is an ability, so it stops while the player is drunk or poisoned (pass the
 * game state to take that into account).
 */
export type Registration = 'yes' | 'maybe' | 'no';

export function registersAs(
  player: PlayerState,
  characterId: CharacterId,
  state?: GameState,
): Registration {
  if (!player.characterId) return 'no';
  if (player.characterId === characterId) return 'yes';
  if (state && !abilityWorks(state, player.id)) return 'no';
  const register = characterModule(player.characterId).mightRegisterAs;
  return register?.(getCharacter(characterId)) ? 'maybe' : 'no';
}

/**
 * The alignments a player could register as to an ability, true alignment first. The Spy might
 * register as good and the Recluse as evil (Storyteller's choice each time).
 */
export function possibleAlignments(state: GameState, player: PlayerState): Alignment[] {
  const own = alignmentOf(player);
  if (!own) return [];
  const alt = player.characterId
    ? characterModule(player.characterId).mightRegisterAlignment
    : undefined;
  return alt && alt !== own && abilityWorks(state, player.id) ? [own, alt] : [own];
}
