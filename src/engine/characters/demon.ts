import type { DayContext, DayNotice } from '../day/notices';
import type { Highlight, NightBehaviour, NightContext, Notice } from '../night/behaviour';
import { SCARLET_WOMAN_MIN_ALIVE, isDemon, scarletWomanHeir } from '../resolution/death';
import { arbitraryDeathsTonight, monkProtected, resolveDemonKill } from '../resolution/demonKill';
import { noEffect } from '../night/effects';
import { twins, twinsBlockGood } from '../resolution/wins';
import { alivePlayers } from '../selectors/life';
import { characterOf, seatedPlayers } from '../selectors/players';
import { abilityUsed, abilityWorks } from '../selectors/status';
import { hasStorytellerCharacter } from '../selectors/storyteller';
import { listOf, note, role, who, type NotePart } from '../day/note';

export type ChooseBehaviour = Extract<NightBehaviour, { kind: 'choose' }>;

/** Extra brief notes and grimoire highlights for one Demon's kill. */
interface DemonExtras {
  notices?(ctx: NightContext): Notice[];
  highlights?(ctx: NightContext): Highlight[];
}

/**
 * "Each night*, choose a player: they die." Shared by every Demon: protection (Monk, Soldier),
 * the Mayor, the Toymaker and the Pit-Hag's arbitrary deaths, plus each Demon's own notes.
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
        if (monkProtected(state, p.id)) {
          notices.push({
            tone: 'info',
            text: `${ctx.label(p.id)} is protected by the Monk tonight.`,
          });
        }
        if (p.characterId === 'soldier') {
          notices.push(
            abilityWorks(state, p.id)
              ? { tone: 'info', text: `${ctx.label(p.id)} is the Soldier: safe from the Demon.` }
              : {
                  tone: 'info',
                  text: `${ctx.label(p.id)} is the Soldier, but drunk or poisoned: they can die.`,
                },
          );
        }
        if (p.characterId === 'mayor' && abilityWorks(state, p.id)) {
          notices.push({
            tone: 'info',
            text: `${ctx.label(p.id)} is the Mayor: if attacked, you may choose someone else to die instead.`,
          });
        }
      }
      if (hasStorytellerCharacter(state, 'toymaker')) {
        notices.push({
          tone: 'info',
          text: "Toymaker: the Demon may choose not to attack (and must, at least once). If they don't, use Skip this step.",
        });
      }
      return [...notices, ...(extras.notices?.(ctx) ?? [])];
    },
    highlights(ctx) {
      const { state } = ctx;
      const extra = extras.highlights?.(ctx) ?? [];
      const general = alivePlayers(state).flatMap((p): Highlight[] => {
        if (extra.some((h) => h.playerId === p.id)) return [];
        if (monkProtected(state, p.id)) {
          return [{ playerId: p.id, tone: 'protected', label: 'Protected by the Monk' }];
        }
        if (p.characterId === 'soldier' && abilityWorks(state, p.id)) {
          return [{ playerId: p.id, tone: 'protected', label: 'Soldier' }];
        }
        if (p.characterId === 'mayor' && abilityWorks(state, p.id)) {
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
 * By day: how the Demon could die in this part of the day in this game (only the ways that exist:
 * while everyone's talking, that's only the Slayer), and what would happen: another Demon lives
 * on, the Scarlet Woman takes over, the Twins stop good winning, or good wins.
 */
export function demonDayNotices(ctx: DayContext): Array<Omit<DayNotice, 'characterId'>> {
  const { state } = ctx;
  const alive = seatedPlayers(state).filter((p) => p.alive);
  const works = (id: string) => abilityWorks(state, id);
  const slayer = alive.find(
    (p) => p.characterId === 'slayer' && works(p.id) && !abilityUsed(state, p.id, 'slayer'),
  );
  const gunslinger = state.nominationsOpen
    ? alive.find((p) => p.characterId === 'gunslinger' && works(p.id))
    : undefined;
  const executable = state.nominationsOpen && !ctx.executionToday;
  // Only if they could die today.
  if (!executable && !slayer && !gunslinger) return [];

  const demon = who(ctx.player);
  const otherDemons = alive.filter((p) => p.id !== ctx.player.id && isDemon(p));
  const heir = scarletWomanHeir(state, ctx.player.id);
  const scarletWoman = alive.find((p) => p.characterId === 'scarletwoman');
  const n = ctx.aliveNonTravellers;
  const pair = twins(state);
  const mastermind = alive.find((p) => p.characterId === 'mastermind' && works(p.id));
  let parts: NotePart[];
  if (otherDemons.length > 0) {
    parts = note`If ${demon} dies, the game continues: ${listOf(otherDemons)} is a Demon too.`;
  } else if (heir) {
    parts = note`If ${demon} dies, the game continues and ${who(heir)} becomes the ${role(ctx.player.characterId!)}.`;
  } else if (twinsBlockGood(state) && pair) {
    parts = note`If ${demon} dies, the game continues: good can't win while ${who(pair.evilTwin)} and ${who(pair.twin)} both live.`;
  } else {
    const why =
      scarletWoman && n < SCARLET_WOMAN_MIN_ALIVE
        ? note`: only ${n} alive, so ${who(scarletWoman)} can't take over`
        : scarletWoman
          ? note`: ${who(scarletWoman)} is drunk or poisoned, so can't take over`
          : [];
    // The Mastermind keeps the game going for a day, but only after an execution.
    parts =
      mastermind && executable
        ? slayer || gunslinger
          ? note`If ${demon} dies, good wins${why}. If they're executed, ${who(mastermind)} keeps the game going 1 more day.`
          : note`If ${demon} is executed, ${who(mastermind)} keeps the game going 1 more day.`
        : note`If ${demon} dies, good wins${why}.`;
  }
  return [{ tone: 'info', parts }];
}
