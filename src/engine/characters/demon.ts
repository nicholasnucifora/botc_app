import { savedBy } from '../resolution/kill';
import { stormCaught } from './storyteller/stormCatcher';
import type { DayContext, DayNotice } from '../day/notices';
import type { Highlight, NightBehaviour, NightContext, Notice } from '../night/behaviour';
import { arbitraryDeathsTonight, monkProtected, resolveDemonKill } from '../resolution/demonKill';
import { noEffect } from '../night/effects';
import { alivePlayers } from '../selectors/life';
import { characterOf, isThe, isTraveller, seatedPlayers } from '../selectors/players';
import { abilityOf, abilityWorks } from '../selectors/status';
import { aftermathOf, whatHappens } from '../day/outcome';
import { ends, listOf, note, who, wins } from '../day/note';

export type ChooseBehaviour = Extract<NightBehaviour, { kind: 'choose' }>;

/** Extra brief notes and grimoire highlights for one Demon's kill. */
interface DemonExtras {
  notices?(ctx: NightContext): Notice[];
  highlights?(ctx: NightContext): Highlight[];
}

/**
 * "Each night*, choose a player: they die." Shared by every Demon: protection (Monk, Soldier),
 * the Mayor and the Pit-Hag's arbitrary deaths, plus each Demon's own notes.
 */
export function demonKill(extras: DemonExtras = {}): ChooseBehaviour {
  return {
    kind: 'choose',
    prompt: 'Choose a player to kill.',
    count: 1,
    allowSelf: true,
    notices(ctx) {
      const { state } = ctx;
      const notices: Notice[] = [];
      if (arbitraryDeathsTonight(state)) {
        notices.push({
          tone: 'warning',
          text: 'The Pit-Hag made a Demon tonight: deaths tonight are your call. You can let this kill happen or not.',
        });
      }
      for (const p of alivePlayers(state)) {
        if (stormCaught(state, p)) {
          notices.push({
            tone: 'info',
            text: `Storm Catcher protects ${ctx.label(p.id)} from the Demon.`,
          });
          continue;
        }
        if (monkProtected(state, p.id)) {
          notices.push({
            tone: 'info',
            text: `${ctx.label(p.id)} is protected by the Monk tonight.`,
          });
        }
        if (abilityOf(state, p) === 'soldier') {
          notices.push(
            abilityWorks(state, p.id)
              ? {
                  tone: 'info',
                  text: `${ctx.label(p.id)} ${isThe(p, 'soldier')}: safe from the Demon.`,
                }
              : {
                  tone: 'info',
                  text: `${ctx.label(p.id)} ${isThe(p, 'soldier')}, but drunk or poisoned: they can die.`,
                },
          );
        }
        if (
          ctx.sober &&
          abilityOf(state, p) === 'mayor' &&
          abilityWorks(state, p.id) &&
          !savedBy(state, p.id, 'demon')
        ) {
          notices.push({
            tone: 'info',
            text: `${ctx.label(p.id)} ${isThe(p, 'mayor')}: if attacked, you may choose someone else to die instead.`,
          });
        }
      }
      return [...notices, ...(extras.notices?.(ctx) ?? [])];
    },
    highlights(ctx) {
      const { state } = ctx;
      const extra = extras.highlights?.(ctx) ?? [];
      const general = alivePlayers(state).flatMap((p): Highlight[] => {
        if (stormCaught(state, p))
          return [{ playerId: p.id, tone: 'protected', label: 'Storm Catcher' }];
        if (extra.some((h) => h.playerId === p.id)) return [];
        if (monkProtected(state, p.id)) {
          return [{ playerId: p.id, tone: 'protected', label: 'Protected by the Monk' }];
        }
        if (abilityOf(state, p) === 'soldier' && abilityWorks(state, p.id)) {
          return [{ playerId: p.id, tone: 'protected', label: 'Soldier' }];
        }
        if (abilityOf(state, p) === 'mayor' && abilityWorks(state, p.id)) {
          return [{ playerId: p.id, tone: 'info', label: 'Mayor (you may bounce)' }];
        }
        if (characterOf(p)?.team === 'minion') {
          return [{ playerId: p.id, tone: 'evil', label: 'Minion' }];
        }
        return [];
      });
      return [...extra, ...general];
    },
    // `ctx.sober` too: choosing the Goon makes them drunk for this very choice.
    decisions: (ctx, [target], answers) =>
      ctx.sober
        ? resolveDemonKill(ctx.state, ctx.actor.id, target!, answers, ctx.newId).decisions
        : [],
    resolve(ctx, [target], answers) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      const kill = resolveDemonKill(ctx.state, ctx.actor.id, target!, answers, ctx.newId);
      return { summary: kill.lines.map((l) => l.text).join(' '), events: kill.events };
    },
  };
}

/**
 * By day, once nominations start: what happens if the Demon is executed (the Scarlet Woman takes
 * over, another Demon lives on, the Twins stop good winning, the Mastermind's extra day, or good
 * wins). With 3 alive, executing anyone else ends it too, so that's said. The Slayer's,
 * Gunslinger's and Witch's notes say what their kills do.
 */
export function demonDayNotices(ctx: DayContext): Array<Omit<DayNotice, 'characterId'>> {
  const { state } = ctx;
  if (!state.nominationsOpen || !ctx.executionPossible) return [];
  const others = seatedPlayers(state).filter(
    (p) => p.alive && p.id !== ctx.player.id && !isTraveller(p),
  );
  const lastThree =
    ctx.aliveNonTravellers === 3 &&
    others.every((p) => aftermathOf(state, p, 'execution').win?.winner === 'evil');
  return [
    {
      tone: lastThree ? 'warning' : 'info',
      parts: note`If ${who(ctx.player)} is executed, ${whatHappens(state, ctx.player, 'execution')}.${lastThree ? note` If ${listOf(others, ' or ')} is, ${ends(wins('evil'))}.` : []}`,
    },
  ];
}
