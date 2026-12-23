import { inform, numberSuggestions } from '../../night/answers';
import type { NightContext } from '../../night/behaviour';
import { demonsInPlay } from '../../night/plan';
import { characterOf, seatedPlayers } from '../../selectors/players';
import type { CharacterModule } from '../types';

/** Steps round the circle between two seats, whichever way is shorter (neighbours: 1). */
function steps(seating: readonly string[], a: string, b: string): number {
  const d = Math.abs(seating.indexOf(a) - seating.indexOf(b));
  return Math.min(d, seating.length - d);
}

/** The Demon and its nearest Minion (evil Travellers aren't Minions). */
function nearest(ctx: NightContext) {
  const { state } = ctx;
  const demons = demonsInPlay(state);
  const living = demons.filter((d) => d.alive);
  const minions = seatedPlayers(state).filter((p) => characterOf(p)?.team === 'minion');
  if (!minions.length) return null;
  // Prioritise living Demons. One closest pair is enough to illustrate a tied distance.
  const pairs = (living.length ? living : demons).flatMap((demon) =>
    minions.map((minion) => ({
      demon,
      minion,
      distance: steps(state.seating, demon.id, minion.id),
    })),
  );
  const closest = pairs.sort((a, b) => a.distance - b.distance)[0];
  if (!closest) return null;
  const { demon, distance } = closest;
  return {
    demon,
    distance,
    minions: pairs.filter((p) => p.demon === demon && p.distance === distance).map((p) => p.minion),
  };
}

const max = (ctx: NightContext) => Math.floor(ctx.state.seating.length / 2);

/** "You start knowing how many steps from the Demon to its nearest Minion." */
export const clockmaker: CharacterModule = {
  id: 'clockmaker',
  night: {
    kind: 'number',
    prompt: 'Steps from the Demon to its nearest Minion',
    max,
    min: 1,
    notices(ctx) {
      const found = nearest(ctx);
      if (!found) return [{ tone: 'warning', text: 'There is no Demon or no Minion in play.' }];
      return [
        {
          tone: 'info',
          text: `The Demon (${ctx.label(found.demon.id)}) is ${found.distance} step${found.distance === 1 ? '' : 's'} from ${found.minions.map((m) => ctx.label(m.id)).join(' and ')}. Next to each other is 1 step.`,
        },
      ];
    },
    highlights(ctx) {
      const found = nearest(ctx);
      if (!found) return [];
      return [
        { playerId: found.demon.id, tone: 'demon', label: 'Demon' },
        ...found.minions.map((m) => ({
          playerId: m.id,
          tone: 'evil' as const,
          label: 'Nearest Minion',
        })),
      ];
    },
    answer(ctx) {
      const found = nearest(ctx);
      if (!found) return { truth: null, options: [] };
      return inform(ctx, { truth: found.distance, options: [] }, numberSuggestions(max(ctx), 1));
    },
  },
};
