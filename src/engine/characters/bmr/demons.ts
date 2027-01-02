import { hasLeft } from '../../day/nominations';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import type { PlayerId } from '../../model/types';
import type {
  AsleepBehaviour,
  ChoiceOutcome,
  NightContext,
  NightBehaviour,
} from '../../night/behaviour';
import { applyEvent } from '../../reducer';
import { allAnswered, type Answers, type Decision } from '../../resolution/decisions';
import { resolveDemonKills, monkProtected, soberSoldier } from '../../resolution/demonKill';
import { lunaticDemon, characterSummary, stepIdOf, chosenLastNight } from '../../selectors/players';
import { goonEffects } from '../../night/goon';
import { abilityWorks, hasAbility, registersAlive } from '../../selectors/status';
import { demonDayNotices, demonKill, type ChooseBehaviour } from '../demon';
import type { CharacterModule } from '../types';
import { nobodyDiedToday, poCharged } from './outsiders';
import { resurrect } from './townsfolk';
import { note, who } from '../../day/note';

/** Poison, protection and alignment may have changed since the last hit.
 * A drunk chooser can still be the first person to pick another Goon. */
function attacks(ctx: NightContext, choices: readonly PlayerId[], answers: Answers) {
  const result = resolveDemonKills(
    ctx.state,
    ctx.actor.id,
    choices,
    answers,
    ctx.newId,
    (state, id, mine) => {
      const reaction = goonEffects({ ...ctx, state }, [id], mine);
      return { ...reaction, blocked: !ctx.sober || reaction.blocked };
    },
  );
  if (!ctx.sober) {
    result.lines.unshift({
      tone: 'warning',
      text: `${ctx.label(ctx.actor.id)} is drunk or poisoned. No attacks take effect.`,
    });
  }
  return result;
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
      parts: ctx.impaired
        ? ctx.player.registersDead
          ? note`${ctx.impaired}. Keep the public death marker. Abilities now count them as alive. If killed, they die for real.`
          : note`${ctx.impaired}. If killed now, they die for real.`
        : ctx.player.freshZombuul
          ? note`${who(ctx.player)} still appears dead to town. The new Zombuul ability can prevent their next death.`
          : ctx.player.registersDead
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
        text: `The player poisoned before (${victims.map((r) => ctx.label(r.playerId)).join(', ')}) faces the attack now, then becomes healthy.`,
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

/** The new poison can remove protection from the previous target before the kill. */
function pukkaTurn(ctx: NightContext, target: PlayerId, answers: Answers) {
  const safe =
    monkProtected(ctx.state, target) || soberSoldier(ctx.state, ctx.state.players[target]!);
  const poison: GameEvent[] =
    ctx.sober && !safe
      ? [
          {
            type: 'ReminderAdded',
            reminderId: ctx.newId(),
            playerId: target,
            label: 'Poisoned',
            sourceCharacterId: 'pukka',
            sourcePlayerId: ctx.actor.id,
            expires: 'never',
          },
        ]
      : [];
  const state = poison.reduce(applyEvent, ctx.state);
  // Self-poisoning (or a new chain of impairment) can disable the Pukka
  // before the previous attack. Keep the old marker until it can resolve.
  const interrupted = ctx.sober && !abilityWorks(state, ctx.actor.id);
  const deaths = pukkaDeaths({ ...ctx, state, sober: ctx.sober && !interrupted }, answers);
  return { ...deaths, safe, interrupted, events: [...poison, ...deaths.events] };
}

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
                  ? `Poisoned by the Pukka before: ${victims.map((r) => ctx.label(r.playerId)).join(', ')}. Check for protection after the Pukka chooses tonight.`
                  : `Poisoned by the Pukka before: ${victims.map((r) => ctx.label(r.playerId)).join(', ')}. The Pukka is drunk or poisoned, so they don't die tonight.`,
              },
            ]
          : [];
      },
    }),
    prompt: 'Choose a player: they are poisoned.',
    decisions: (ctx, [target], answers) => pukkaTurn(ctx, target!, answers).decisions,
    resolve(ctx, [target], answers) {
      const deaths = pukkaTurn(ctx, target!, answers);
      const first = deaths.interrupted
        ? target === ctx.actor.id
          ? 'The Pukka poisoned themself. They cannot kill or poison again while poisoned. Any earlier poison pauses until they are healthy.'
          : 'The new poison disabled the Pukka. Any earlier poison pauses until their ability works again.'
        : ctx.sober && deaths.safe
          ? `${ctx.label(target!)} is safe from the Demon. The Pukka leaves no new poison.`
          : ctx.sober
            ? `${ctx.label(target!)} is poisoned. Check for their death at the Pukka's next step.`
            : `The Pukka is drunk or poisoned: ${ctx.label(target!)} isn't poisoned.`;
      return {
        summary: [first, say(deaths.lines)].filter(Boolean).join(' '),
        events: deaths.events,
      };
    },
    asleep: pukkaAsleep,
  },
  dayNotices: demonDayNotices,
};

/** The dead players the Shabaloth chose last night, who might be regurgitated. */
function regurgitable(state: GameState, actorId: PlayerId, night: number): PlayerId[] {
  const actor = state.players[actorId];
  if (!actor || !actor.alive) return [];
  return chosenLastNight(state, actor, 'shabaloth', night).filter(
    (id) => !hasLeft(state, id) && !registersAlive(state, state.players[id]!),
  );
}

/** ★ Before the Shabaloth wakes, you may bring back one dead player it chose last night. */
function regurgitation(ctx: NightContext, answers: Answers) {
  const done = ctx.state.completedSteps.some(
    (s) => s.night === ctx.night && s.stepId === `before-turn-${stepIdOf(ctx.actor, 'shabaloth')}`,
  );
  const candidates = ctx.sober && !done ? regurgitable(ctx.state, ctx.actor.id, ctx.night) : [];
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
    text:
      ctx.state.players[chosen]?.characterId === 'zombuul'
        ? `${ctx.label(chosen)} returns as a Zombuul with a fresh first death. Announce the return at dawn only if they still appear alive.`
        : `${ctx.label(chosen)} is regurgitated: alive again with their ability. Check the dawn announcement after all night actions.`,
  };
}

/** Resolve before handing over the phone. Old games may still have a single combined step. */
const beforeShabaloth: NightBehaviour = {
  kind: 'decide',
  decisions: (ctx, answers) => regurgitation(ctx, answers).decisions,
  resolve(ctx, answers) {
    const back = regurgitation(ctx, answers);
    return { summary: back.text || 'Nobody comes back.', events: back.events };
  },
};

/** The Shabaloth's attacks, after any regurgitation. */
function shabalothTurn(ctx: NightContext, choices: readonly PlayerId[], answers: Answers) {
  const back = regurgitation(ctx, answers);
  const state: GameState = back.events.reduce(applyEvent, ctx.state);
  const kills = attacks({ ...ctx, state }, choices, answers);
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
  beforeTurn: {
    available: ({ state, player, night }) => regurgitable(state, player.id, night).length > 0,
    behaviour: beforeShabaloth,
  },
  night: {
    ...demonKill({}),
    prompt: 'Choose 2 players in attack order.',
    count: 2,
    attackOrder: 'real',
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
    prompt: (ctx) =>
      poCharged(
        ctx.state,
        stepIdOf(ctx.actor, lunaticDemon(ctx.actor) ? 'lunatic' : 'po'),
        ctx.night,
      )
        ? 'Choose 3 different players in attack order.'
        : 'Choose a player to kill, or choose nobody to attack three players next time.',
    count: (ctx) => (poCharged(ctx.state, stepIdOf(ctx.actor, 'po'), ctx.night) ? 3 : 1),
    optional: (ctx) => !poCharged(ctx.state, stepIdOf(ctx.actor, 'po'), ctx.night),
    attackOrder: 'real',
    decisions: (ctx, choices, answers) => attacks(ctx, choices, answers).decisions,
    resolve(ctx, choices, answers) {
      const kills = attacks(ctx, choices, answers);
      return { summary: say(kills.lines), events: kills.events };
    },
  },
  dayNotices: demonDayNotices,
};
