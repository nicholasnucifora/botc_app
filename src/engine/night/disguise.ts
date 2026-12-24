import { findCharacter, getCharacter } from '../../data/characters';
import type { PlayerState } from '../model/state';
import { gameScript } from '../setup/bootlegger';
import type { Decision } from '../resolution/decisions';
import type { NightContext, NightBehaviour } from './behaviour';

/** Newly created Drunks and Lunatics must never be shown their real token,
 * including when resuming a game with no saved choice. */
export function disguise(player: PlayerState) {
  const expected = player.characterId === 'lunatic' ? 'demon' : 'townsfolk';
  const role = player.believedCharacterId && findCharacter(player.believedCharacterId);
  return role && role.team === expected ? role.id : null;
}

export function disguiseChoice(ctx: NightContext, lunatic: boolean): Decision {
  return {
    id: 'believes',
    pick: 'character',
    question: `Which ${lunatic ? 'Demon' : 'Townsfolk'} does ${ctx.label(ctx.actor.id)} think they are?`,
    options: gameScript(ctx.state)
      .characterIds.filter((id) => getCharacter(id).team === (lunatic ? 'demon' : 'townsfolk'))
      .map((value) => ({ value, label: getCharacter(value).name })),
  };
}
export const chooseDisguise: NightBehaviour = {
  kind: 'decide',
  decisions(ctx) {
    return [disguiseChoice(ctx, ctx.actor.characterId === 'lunatic')];
  },
  resolve(ctx, answers) {
    const id = answers.believes;
    if (!id) return { summary: '', events: [] };
    const change = ctx.state.characterChanges.findLast((c) => c.playerId === ctx.actor.id);
    const keeps =
      ctx.actor.characterId === 'drunk' && change?.cause === 'pithag' && change.from === id;
    return {
      summary: `${ctx.label(ctx.actor.id)} thinks they are the ${getCharacter(id).name}.${keeps ? ' Keep the change secret. Continue their usual turns with no working ability.' : ''}`,
      events: [{ type: 'DrunkCharacterChosen', playerId: ctx.actor.id, believedCharacterId: id }],
    };
  },
};
