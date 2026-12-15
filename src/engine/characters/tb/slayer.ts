import { seatedPlayers } from '../../selectors/players';
import { abilityUsed, abilityWorks, usesLeft } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';
import { whatHappens } from '../../day/outcome';
import { isDemon } from '../../resolution/death';

/** "Once per game, during the day, publicly choose a player: if they are the Demon, they die." */
export const slayer: CharacterModule = {
  id: 'slayer',
  dayNotices(ctx) {
    if (abilityUsed(ctx.state, ctx.player.id, 'slayer')) return [];
    const act = { label: 'Slayer shot', kind: 'slayer' as const, actorId: ctx.player.id };
    if (ctx.impaired) {
      return [
        {
          tone: 'warning',
          parts: note`${ctx.impaired}: their shot does nothing, and it's still used up.`,
          act,
        },
      ];
    }
    const alive = seatedPlayers(ctx.state).filter((p) => p.alive);
    const recluse = alive.find((p) => p.characterId === 'recluse' && abilityWorks(ctx.state, p.id));
    const slayer = who(ctx.player);
    // What shooting each Demon does (a Demon dies to it: a Recluse might, your call).
    const shots = [
      ...alive
        .filter(isDemon)
        .map(
          (demon) =>
            note` If ${slayer} shoots ${who(demon)}, ${whatHappens(ctx.state, demon, 'slayer')}.`,
        ),
      ...(recluse
        ? [
            note` If ${slayer} shoots ${who(recluse)}, it’s your call if they die (they might register as the Demon).`,
          ]
        : []),
    ];
    return [
      {
        tone: 'info',
        parts: note`${ctx.subject} can shoot ${usesLeft(ctx.state, ctx.player.id, 'slayer') > 1 ? 'twice today (the Barista)' : 'once'}.${shots.flat()}`,
        act,
      },
    ];
  },
};
