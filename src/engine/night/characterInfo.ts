import { getCharacter } from '../../data/characters';
import { getScript } from '../../data/scripts';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { isTraveller, seatedPlayers } from '../selectors/players';
import { registersAs } from '../selectors/registration';
import type { Answer } from './behaviour';

/**
 * Which character token to show about a player (Ravenkeeper, Undertaker): their true character
 * (the Drunk shows as the Drunk, never their believed Townsfolk), plus any character the Spy or
 * Recluse might register as. Nothing is suggested when the info character is drunk or
 * poisoned: that's the Storyteller's call.
 */
export function characterAnswer(
  state: GameState,
  target: PlayerState,
  sober: boolean,
  label: (id: PlayerId) => string,
): Answer<CharacterId> {
  if (!sober || !target.characterId) return { truth: null, options: [] };
  const name = getCharacter(target.characterId).name;
  const options = characterChoices(state)
    .filter((c) => c !== target.characterId && registersAs(target, c, state) === 'maybe')
    .map((c) => ({
      value: c,
      reason: `If ${label(target.id)} (${name}) registers as the ${getCharacter(c).name}`,
    }));
  return { truth: target.characterId, options };
}

/** Every character token that could be shown: the script's, plus Travellers in play. */
export function characterChoices(state: GameState): CharacterId[] {
  const travellers = seatedPlayers(state)
    .filter(isTraveller)
    .map((p) => p.characterId!);
  return [...new Set([...getScript(state.scriptId).characterIds, ...travellers])];
}
