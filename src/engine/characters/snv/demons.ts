import { savedBy } from '../../resolution/kill';
import { fangGuJumped } from '../../resolution/demonKill';
import { alivePlayers } from '../../selectors/life';
import { characterOf, nearestTownsfolk } from '../../selectors/players';
import { duskWin } from '../../resolution/wins';
import { remindersOn, vortoxWorks } from '../../selectors/status';
import { demonDayNotices, demonKill } from '../demon';
import { ivoryBlocks } from '../storyteller/spiritOfIvory';
import type { Notice } from '../../night/behaviour';
import type { CharacterModule } from '../types';
import { ends, note, who, wins } from '../../day/note';

/**
 * "Each night*, choose a player: they die. The 1st Outsider this kills becomes an evil Fang Gu
 * & you die instead. [+1 Outsider]"
 */
export const fanggu: CharacterModule = {
  id: 'fanggu',
  setupModifier: (counts) => ({
    ...counts,
    townsfolk: counts.townsfolk - 1,
    outsider: counts.outsider + 1,
  }),
  night: demonKill({
    notices(ctx) {
      if (fangGuJumped(ctx.state)) {
        return [
          { tone: 'info', text: 'The Fang Gu has already jumped once: kills are normal now.' },
        ];
      }
      if (!ctx.actor.alive || savedBy(ctx.state, ctx.actor.id, 'demon'))
        return [
          { tone: 'info', text: 'The Fang Gu cannot die tonight. Attacks resolve without a jump.' },
        ];
      const outsiders = alivePlayers(ctx.state).filter(
        (p) => !savedBy(ctx.state, p.id, 'demon') && characterOf(p)?.team === 'outsider',
      );
      const eligible = outsiders.filter((p) => !ivoryBlocks(ctx.state, p));
      const notices: Notice[] = [];
      if (eligible.length < outsiders.length)
        notices.push({
          tone: 'warning',
          text: 'Spirit of Ivory · The evil team is full. A good Outsider can die, but the Fang Gu can’t jump to them.',
        });
      if (eligible.length)
        notices.push({
          tone: 'info',
          text: `If the attack would kill one of these Outsiders (${eligible.map((p) => ctx.label(p.id)).join(', ')}), they become an evil Fang Gu and the old Fang Gu dies instead (once per game).`,
        });
      return notices;
    },
    highlights: (ctx) =>
      fangGuJumped(ctx.state) || !ctx.actor.alive || savedBy(ctx.state, ctx.actor.id, 'demon')
        ? []
        : alivePlayers(ctx.state)
            .filter(
              (p) =>
                !savedBy(ctx.state, p.id, 'demon') &&
                characterOf(p)?.team === 'outsider' &&
                !ivoryBlocks(ctx.state, p),
            )
            .map((p) => ({ playerId: p.id, tone: 'info' as const, label: 'Outsider (jump)' })),
  }),
  dayNotices: demonDayNotices,
};

/**
 * "Each night*, choose a player: they die. Minions you kill keep their ability & poison 1
 * Townsfolk neighbor. [-1 Outsider]" If there are no Outsiders, no Townsfolk is added.
 */
export const vigormortis: CharacterModule = {
  id: 'vigormortis',
  setupModifier: (counts) =>
    counts.outsider > 0
      ? { ...counts, townsfolk: counts.townsfolk + 1, outsider: counts.outsider - 1 }
      : counts,
  night: demonKill({
    notices: () => [
      {
        tone: 'info',
        text: 'If they kill a Minion, that Minion keeps their ability (and still wakes), and you choose one of its Townsfolk neighbours to poison.',
      },
    ],
  }),
  dayNotices: demonDayNotices,
};

/** "Each night*, choose a player: they die. Your 2 Townsfolk neighbors are poisoned." */
export const nodashii: CharacterModule = {
  id: 'nodashii',
  night: demonKill({
    notices(ctx) {
      const poisoned = nearestTownsfolk(ctx.state, ctx.actor.id).filter((id) =>
        remindersOn(ctx.state, id).some(
          (r) => r.sourceCharacterId === 'nodashii' && r.sourcePlayerId === ctx.actor.id,
        ),
      );
      return poisoned.length > 0 && ctx.sober
        ? [
            {
              tone: 'info',
              text: `Poisoned by the No Dashii: ${poisoned.map((id) => ctx.label(id)).join(' and ')}.`,
            },
          ]
        : [];
    },
    highlights: (ctx) =>
      alivePlayers(ctx.state)
        .filter((p) =>
          remindersOn(ctx.state, p.id).some(
            (r) => r.sourceCharacterId === 'nodashii' && r.sourcePlayerId === ctx.actor.id,
          ),
        )
        .map((p) => ({
          playerId: p.id,
          tone: 'neighbour' as const,
          label: 'Poisoned (No Dashii)',
        })),
  }),
  dayNotices: demonDayNotices,
};

/**
 * "Each night*, choose a player: they die. Townsfolk abilities yield false info. Each day, if
 * no-one is executed, evil wins."
 */
export const vortox: CharacterModule = {
  id: 'vortox',
  night: demonKill(),
  dayNotices(ctx) {
    const notices = demonDayNotices(ctx);
    if (
      vortoxWorks(ctx.state) &&
      !ctx.executionToday &&
      ctx.state.phase.kind === 'day' &&
      duskWin(ctx.state, ctx.state.phase.day)?.winner === 'evil'
    ) {
      notices.push({
        tone: 'warning',
        parts: note`If nobody is executed today, at dusk ${ends(wins('evil'))} (${who(ctx.player)}; exiles don’t count).`,
        when: 'nominations',
      });
    }
    return notices;
  },
};
