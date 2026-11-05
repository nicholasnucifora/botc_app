import { getCharacter } from '../../../data/characters';
import { getScript } from '../../../data/scripts';
import { alignmentOf } from '../../selectors/players';
import { hasAbility } from '../../selectors/status';
import type { DayStage } from '../../day/notices';
import type { CharacterModule } from '../types';

/**
 * "On your 1st night, you gain a Townsfolk ability (if good), or a Minion ability (if evil)."
 * ★ You choose which (from the script); they're told, and act as it from then on.
 */
export const apprentice: CharacterModule = {
  id: 'apprentice',
  wakes: ({ state, player }) => hasAbility(state, player.id) && !player.gainedAbility,
  night: {
    kind: 'decide',
    notices: (ctx) => [
      {
        tone: 'info',
        text: `${ctx.actor.name} is ${alignmentOf(ctx.actor) ?? 'unknown alignment'}: choose a ${alignmentOf(ctx.actor) === 'evil' ? 'Minion' : 'Townsfolk'} ability for them (one not in play is best). They're told next.`,
      },
    ],
    decisions(ctx) {
      const team = alignmentOf(ctx.actor) === 'evil' ? 'minion' : 'townsfolk';
      return [
        {
          id: 'ability',
          question: `Which ${team === 'minion' ? 'Minion' : 'Townsfolk'} ability do they gain?`,
          options: getScript(ctx.state.scriptId)
            .characterIds.filter((id) => getCharacter(id).team === team)
            .map((id) => ({ value: id, label: getCharacter(id).name })),
        },
      ];
    },
    resolve(ctx, answers) {
      const ability = answers.ability;
      if (!ability) return { summary: '', events: [] };
      return {
        summary: `${ctx.actor.name} gains the ${getCharacter(ability).name}'s ability and acts as it from now on.`,
        events: [
          {
            type: 'AbilityGained',
            playerId: ctx.actor.id,
            characterId: ability,
            cause: 'apprentice',
          },
        ],
      };
    },
  },
};

/** Day-only Travellers about seats, nominations and votes: a reminder, you run them. */
const rule = (id: string, text: string, when?: DayStage): CharacterModule => ({
  id,
  ...(when && { dayNoticesWhen: when }),
  dayNotices: (ctx) => [
    { tone: 'info', text: `${ctx.label(ctx.player.id)} is the ${getCharacter(id).name}: ${text}` },
  ],
});

export const matron = rule(
  'matron',
  'each day they may swap up to 3 pairs of players’ seats, and players may not leave their seats to talk in private.',
);
export const judge = rule(
  'judge',
  'once per game, after someone else nominates, they may force that execution to pass or fail (record a forced execution with Execution).',
  'nominations',
);
export const bishop = rule(
  'bishop',
  'only you (the Storyteller) can nominate, and at least 1 opposing player must be nominated each day.',
  'nominations',
);
export const voudon = rule(
  'voudon',
  "only they and the dead can vote (no vote tokens needed), and a 50% majority isn't required.",
  'nominations',
);
