import type { CharacterModule } from '../types';
import { note, strong, who } from '../../day/note';
import { whatHappens } from '../../day/outcome';
import { isDemon } from '../../resolution/death';
import { seatedPlayers } from '../../selectors/players';
import { abilityUsed } from '../../selectors/status';

/** "Each day, after the 1st vote has been tallied, you may choose a player that voted: they die." */
export const gunslinger: CharacterModule = {
  id: 'gunslinger',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) => {
    // Once a day.
    if (abilityUsed(ctx.state, ctx.player.id, 'gunslinger')) return [];
    const demons = seatedPlayers(ctx.state).filter((p) => p.alive && isDemon(p));
    const shots = demons.map(
      (demon) => note` If it's ${who(demon)}, ${whatHappens(ctx.state, demon, 'gunslinger')}.`,
    );
    return [
      {
        tone: 'info',
        parts: note`After the first vote is tallied, ${who(ctx.player)} may choose a player who voted: ${strong('they die')}.${shots.flat()}`,
        act: { label: 'Gunslinger shot', kind: 'gunslinger' as const, actorId: ctx.player.id },
      },
    ];
  },
};
