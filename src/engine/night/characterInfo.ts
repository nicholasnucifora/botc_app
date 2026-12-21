import { getCharacter } from '../../data/characters';
import { getScript } from '../../data/scripts';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId } from '../model/types';
import { isTraveller, seatedPlayers } from '../selectors/players';
import { registersAs } from '../selectors/registration';
import { characterSuggestions, inform } from './answers';
import type { Answer, NightContext } from './behaviour';

/**
 * Which character token to show about a player (Ravenkeeper, Undertaker): their true character
 * (the Drunk shows as the Drunk, never their believed Townsfolk), plus any character the Spy or
 * Recluse might register as. For a drunk or poisoned player (or under the Vortox) the truth is
 * only a reference, with a few believable wrong tokens suggested.
 */
export function characterAnswer(ctx: NightContext, target: PlayerState): Answer<CharacterId> {
  const { state } = ctx;
  if (ctx.revolutionary?.playerId === target.id && ctx.revolutionary.characterId)
    return inform(
      ctx,
      { truth: ctx.revolutionary.characterId, options: [] },
      characterSuggestions(state),
    );
  if (!target.characterId) return { truth: null, options: [] };
  const name = getCharacter(target.characterId).name;
  const options = characterChoices(state)
    .filter((c) => c !== target.characterId && registersAs(target, c, state) === 'maybe')
    .map((c) => ({
      value: c,
      reason: `If ${ctx.label(target.id)} (${name}) registers as the ${getCharacter(c).name}`,
    }));
  return inform(ctx, { truth: target.characterId, options }, characterSuggestions(state));
}

/** Every character token that could be shown: the script's, plus Travellers in play. */
export function characterChoices(state: GameState): CharacterId[] {
  const travellers = seatedPlayers(state)
    .filter(isTraveller)
    .map((p) => p.characterId!);
  return [...new Set([...getScript(state.scriptId).characterIds, ...travellers])];
}
