import { fixedNominator } from '../../day/nominations';
import { isTraveller, seatedPlayers } from '../../selectors/players';
import { abilityOf, abilityUsed, abilityWorks } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { note, strong, who } from '../../day/note';

/**
 * "The 1st time you are nominated, if the nominator is a Townsfolk, they are executed
 * immediately." Used up by the first nomination whatever happens.
 */
export const virgin: CharacterModule = {
  id: 'virgin',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    if (
      isTraveller(ctx.player) ||
      !ctx.executionPossible ||
      abilityUsed(ctx.state, ctx.player.id, 'virgin')
    )
      return [];
    const act = { label: 'Virgin nominated', kind: 'virgin' as const, actorId: ctx.player.id };
    const fixed = fixedNominator(ctx.state, ctx.player.id);
    if (fixed && (fixed.byStoryteller || fixed.player.characterId === 'butcher'))
      return [
        {
          tone: 'info',
          parts: fixed.byStoryteller
            ? note`If the Storyteller nominates ${ctx.subject}, mark the nomination. Nobody is executed by the Virgin.`
            : note`If ${who(fixed.player)} (Butcher) nominates ${ctx.subject}, mark the nomination. The Butcher is a Traveller, so vote as usual.`,
          act,
        },
      ];
    if (ctx.impaired) {
      return [
        {
          tone: 'warning',
          parts: note`${ctx.impaired}: nothing happens when they're nominated, and it's still used up.`,
          act,
        },
      ];
    }
    // Only the dead can't nominate, so only living players matter here.
    const alive = seatedPlayers(ctx.state).filter((p) => p.alive);
    const butcher = alive.some((p) => p.characterId === 'butcher' && abilityWorks(ctx.state, p.id));
    const spy = alive.find(
      (p) => abilityOf(ctx.state, p) === 'spy' && abilityWorks(ctx.state, p.id),
    );
    const drunk = alive.find((p) => p.characterId === 'drunk');
    return [
      {
        tone: 'info',
        parts: note`The first time ${ctx.subject} is nominated, if it's by a Townsfolk, ${strong(butcher ? 'that player is executed immediately' : 'that player is executed and the day ends')}.${spy ? note` ${who(spy)} might count as a Townsfolk (your call).` : []}${drunk ? note` ${who(drunk)} doesn't count as one.` : []}`,
        act,
      },
    ];
  },
};
