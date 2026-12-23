import { findCharacter, getCharacter } from '../../data/characters';
import type { PlayerState } from '../model/state';
import { gameScript } from '../setup/bootlegger';
import type { NightBehaviour } from './behaviour';

/** Newly created Drunks and Lunatics must never be shown their real token,
 * including when resuming a game with no saved choice. */
export function disguise(player: PlayerState) {
  const expected = player.characterId === 'lunatic' ? 'demon' : 'townsfolk';
  const role = player.believedCharacterId && findCharacter(player.believedCharacterId);
  return role && role.team === expected ? role.id : null;
}

export const chooseDisguise: NightBehaviour = {
  kind: 'decide',
  decisions(ctx) {
    const lunatic = ctx.actor.characterId === 'lunatic';
    return [
      {
        id: 'believes',
        pick: 'character',
        question: `Which ${lunatic ? 'Demon' : 'Townsfolk'} does ${ctx.label(ctx.actor.id)} think they are?`,
        options: gameScript(ctx.state)
          .characterIds.filter((id) => getCharacter(id).team === (lunatic ? 'demon' : 'townsfolk'))
          .map((value) => ({ value, label: getCharacter(value).name })),
      },
    ];
  },
  resolve(ctx, answers) {
    const id = answers.believes;
    if (!id) return { summary: '', events: [] };
    return {
      summary: `${ctx.label(ctx.actor.id)} thinks they are the ${getCharacter(id).name}.`,
      events: [{ type: 'DrunkCharacterChosen', playerId: ctx.actor.id, believedCharacterId: id }],
    };
  },
};
