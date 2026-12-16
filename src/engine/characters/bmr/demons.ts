import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import type { PlayerId } from '../../model/types';
import type { AsleepBehaviour, ChoiceOutcome, NightContext } from '../../night/behaviour';
import { applyEvent } from '../../reducer';
import { allAnswered, type Answers, type Decision } from '../../resolution/decisions';
import { resolveDemonKills } from '../../resolution/demonKill';
import { characterSummary, stepIdOf } from '../../selectors/players';
import { hasAbility } from '../../selectors/status';
import { demonDayNotices, demonKill, type ChooseBehaviour } from '../demon';
import type { CharacterModule } from '../types';
import { nobodyDiedToday, poCharged } from './outsiders';
import { resurrect } from './townsfolk';
import { note, who } from '../../day/note';

/**
 * Several attacks one after another; from the Goon on (if chosen), they fail. None if the Demon
 * is drunk or poisoned.
 */
function attacks(ctx: NightContext, choices: readonly PlayerId[]): PlayerId[] {
  if (!ctx.sober) return [];
  return ctx.goonAt === undefined ? [...choices] : choices.slice(0, ctx.goonAt);
}

/** Text for a list of outcome lines. */
const say = (lines: ReadonlyArray<{ text: string }>) => lines.map((l) => l.text).join(' ');

/**
 * "Each night*, if no-one died today, choose a player: they die. The 1st time you die, you live
 * but register as dead." (The first death: resolution/kill.ts.)
 */
export const zombuul: CharacterModule = {
  id: 'zombuul',
  wakes: ({ state, player, night }) =>
    night > 1 && hasAbility(state, player.id) && nobodyDiedToday(state, night - 1),
  night: demonKill({
    notices: () => [{ tone: 'info', text: 'Nobody died today, so the Zombuul wakes to kill.' }],
  }),
  dayNotices(ctx) {
    const notices = demonDayNotices(ctx);
    notices.push({
      tone: 'info',
      parts: ctx.player.registersDead
        ? note`${who(ctx.player)} is "dead" but alive: if they die again, it's for real.`
        : note`${who(ctx.player)} only kills tonight if nobody dies today. The first time they die, they live but seem dead (announce them as dead).`,
      when: 'nominations',
    });
    return notices;
  },
};

/** The Pukka's earlier victims (poisoned on a previous night, by this Pukka). */
function pukkaVictims(ctx: NightContext) {
  const tonight = ctx.state.phase;
  return ctx.state.reminders.filter(
    (r) =>
      r.sourceCharacterId === 'pukka' &&
      r.sourcePlayerId === ctx.actor.id &&
      r.label === 'Poisoned' &&
      !(tonight.kind === 'night' && r.phase.kind === 'night' && r.phase.night === tonight.night),
  );
}

/**
 * The Pukka's earlier victim dies (as a Demon attack, so protection applies) and is then
 * healthy. Not while the Pukka is drunk or poisoned: the poison waits until it's sober.
 */
function pukkaDeaths(ctx: NightContext, answers: Answers) {
  const victims = pukkaVictims(ctx);
  if (!ctx.sober || victims.length === 0) {
    return { decisions: [], lines: [], events: [] as GameEvent[] };
  }
  const kills = resolveDemonKills(
    ctx.state,
    ctx.actor.id,
    victims.map((r) => r.playerId),
    answers,
    ctx.newId,
  );
  return {
    decisions: kills.decisions,
    lines: [
      {
        text: `The player poisoned before (${victims.map((r) => ctx.label(r.playerId)).join(', ')}) dies now, then is healthy:`,
      },
      ...kills.lines,
    ],
    events: [
      ...kills.events,
      ...victims.map((r): GameEvent => ({ type: 'ReminderRemoved', reminderId: r.id })),
    ],
  };
}

const pukkaAsleep: AsleepBehaviour = {
  decisions: (ctx, answers) => pukkaDeaths(ctx, answers).decisions,
  resolve(ctx, answers): ChoiceOutcome {
    const deaths = pukkaDeaths(ctx, answers);
    return {
      summary: deaths.lines.length > 0 ? say(deaths.lines) : 'Nothing happens.',
      events: deaths.events,
    };
  },
};

/**
 * "Each night, choose a player: they are poisoned. The previously poisoned player dies then
 * becomes healthy." Acts on the first night too.
 */
export const pukka: CharacterModule = {
  id: 'pukka',
  night: {
    ...demonKill({
      notices(ctx) {
        const victims = pukkaVictims(ctx);
        return victims.length > 0
          ? [
              {
                tone: 'info',
                text: ctx.sober
                  ? `Poisoned by the Pukka before: ${victims.map((r) => ctx.label(r.playerId)).join(', ')}. They die after the Pukka chooses tonight.`
                  : `Poisoned by the Pukka before: ${victims.map((r) => ctx.label(r.playerId)).join(', ')}. The Pukka is drunk or poisoned, so they don't die tonight.`,
              },
            ]
          : [];
      },
    }),
    prompt: 'Choose a player: they are poisoned.',
    decisions: (ctx, _choices, answers) => pukkaDeaths(ctx, answers).decisions,
    resolve(ctx, [target], answers) {
      const deaths = pukkaDeaths(ctx, answers);
      const poison: GameEvent[] = ctx.sober
        ? [
            {
              type: 'ReminderAdded',
              reminderId: ctx.newId(),
              playerId: target!,
              label: 'Poisoned',
              sourceCharacterId: 'pukka',
              sourcePlayerId: ctx.actor.id,
              expires: 'never',
            },
          ]
        : [];
      const first = ctx.sober
        ? `${ctx.label(target!)} is poisoned. They die at the Pukka's next step.`
        : `The Pukka is drunk or poisoned: ${ctx.label(target!)} isn't poisoned.`;
      return {
        summary: [first, say(deaths.lines)].filter(Boolean).join(' '),
        events: [...poison, ...deaths.events],
      };
    },
    asleep: pukkaAsleep,
  },
  dayNotices: demonDayNotices,
};

/** The dead players the Shabaloth chose last night, who might be regurgitated. */
function regurgitable(ctx: NightContext): PlayerId[] {
  const step = ctx.state.completedSteps.find(
    (s) =>
      s.night === ctx.night - 1 &&
      s.stepId === stepIdOf(ctx.actor, 'shabaloth') &&
      s.result.kind === 'choice',
  );
  if (step?.result.kind !== 'choice') return [];
  return [...new Set(step.result.playerIds)].filter((id) => !ctx.state.players[id]?.alive);
}

/** ★ Before the Shabaloth wakes, you may bring back one dead player it chose last night. */
function regurgitation(ctx: NightContext, answers: Answers) {
  const candidates = ctx.sober ? regurgitable(ctx) : [];
  if (candidates.length === 0) return { decisions: [], events: [] as GameEvent[], text: '' };
  const decision: Decision = {
    id: 'regurgitate',
    pick: 'player',
    question: 'Before the Shabaloth wakes: regurgitate one of last night’s victims? (Your call.)',
    options: [
      ...candidates.map((id) => ({
        value: id,
        label: `${ctx.state.players[id]!.name} comes back (${characterSummary(ctx.state.players[id]!)})`,
      })),
      { value: 'none', label: 'Nobody comes back' },
    ],
  };
  const chosen = answers.regurgitate;
  if (!allAnswered([decision], answers) || chosen === 'none' || !chosen) {
    return { decisions: [decision], events: [] as GameEvent[], text: '' };
  }
  return {
    decisions: [decision],
    events: resurrect(ctx.state, chosen, 'shabaloth'),
    text: `${ctx.label(chosen)} is regurgitated: alive again with their ability. At dawn, say they're alive (not why).`,
  };
}

/** The Shabaloth's attacks, after any regurgitation. */
function shabalothTurn(ctx: NightContext, choices: readonly PlayerId[], answers: Answers) {
  const back = regurgitation(ctx, answers);
  const state: GameState = back.events.reduce(applyEvent, ctx.state);
  const kills = resolveDemonKills(state, ctx.actor.id, attacks(ctx, choices), answers, ctx.newId);
  return {
    decisions: [...back.decisions, ...kills.decisions],
    summary: [back.text, say(kills.lines)].filter(Boolean).join(' '),
    events: [...back.events, ...kills.events],
  };
}

/**
 * "Each night*, choose 2 players: they die. A dead player you chose last night might be
 * regurgitated."
 */
export const shabaloth: CharacterModule = {
  id: 'shabaloth',
  night: {
    ...demonKill({
      notices(ctx) {
        const back = regurgitable(ctx);
        return back.length > 0 && ctx.sober
          ? [
              {
                tone: 'info',
                text: `Before it wakes, you may regurgitate one of: ${back.map(ctx.label).join(', ')}.`,
              },
            ]
          : [];
      },
    }),
    prompt: 'Choose 2 players to kill.',
    count: 2,
    sequential: true,
    decisions: (ctx, choices, answers) => shabalothTurn(ctx, choices, answers).decisions,
    resolve(ctx, choices, answers) {
      const turn = shabalothTurn(ctx, choices, answers);
      return { summary: turn.summary, events: turn.events };
    },
    asleep: {
      decisions: (ctx, answers) => regurgitation(ctx, answers).decisions,
      resolve(ctx, answers) {
        const back = regurgitation(ctx, answers);
        return { summary: back.text || 'Nothing happens.', events: back.events };
      },
    },
  },
  dayNotices: demonDayNotices,
};

const poBase: ChooseBehaviour = demonKill({
  notices: (ctx) =>
    poCharged(ctx.state, stepIdOf(ctx.actor, 'po'), ctx.night)
      ? [
          {
            tone: 'warning',
            text: 'The Po chose no-one last time: tonight they must choose 3 players.',
          },
        ]
      : [{ tone: 'info', text: 'The Po may choose no-one tonight: then next time they choose 3.' }],
});

/**
 * "Each night*, you may choose a player: they die. If your last choice was no-one, choose 3
 * players tonight."
 */
export const po: CharacterModule = {
  id: 'po',
  night: {
    ...poBase,
    prompt: 'You may choose a player to kill (or no-one: then next time, 3).',
    count: (ctx) => (poCharged(ctx.state, stepIdOf(ctx.actor, 'po'), ctx.night) ? 3 : 1),
    optional: (ctx) => !poCharged(ctx.state, stepIdOf(ctx.actor, 'po'), ctx.night),
    sequential: true,
    decisions: (ctx, choices, answers) =>
      resolveDemonKills(ctx.state, ctx.actor.id, attacks(ctx, choices), answers, ctx.newId)
        .decisions,
    resolve(ctx, choices, answers) {
      const kills = resolveDemonKills(
        ctx.state,
        ctx.actor.id,
        attacks(ctx, choices),
        answers,
        ctx.newId,
      );
      return { summary: say(kills.lines), events: kills.events };
    },
  },
  dayNotices: demonDayNotices,
};
