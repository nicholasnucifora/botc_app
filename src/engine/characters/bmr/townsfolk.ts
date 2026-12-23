import { getCharacter } from '../../../data/characters';
import { gameScript } from '../../setup/bootlegger';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import type { PlayerId } from '../../model/types';
import { inform, numberSuggestions } from '../../night/answers';
import type { Decision } from '../../resolution/decisions';
import { characterChoices } from '../../night/characterInfo';
import { noEffect, reminderFromActor } from '../../night/effects';
import { YES_NO, allAnswered } from '../../resolution/decisions';
import { killPlayer, teaLadyFor } from '../../resolution/kill';
import { alivePlayers } from '../../selectors/life';
import {
  actsAs,
  appearsAlive,
  alignmentOf,
  characterOf,
  characterSummary,
  firstNightWith,
  seatedPlayers,
  stepIdOf,
} from '../../selectors/players';
import { registersAs, registersAsTeam } from '../../selectors/registration';
import { abilityUsed, hasAbility, remindersOn } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { wokeTonight } from './woke';
import { listOf, note, strong, who } from '../../day/note';

/** "Used up" for once-per-game abilities: no source player, so it lasts whatever happens. */
function usedUp(newId: () => string, playerId: PlayerId, characterId: string): GameEvent {
  return {
    type: 'ReminderAdded',
    reminderId: newId(),
    playerId,
    label: 'No Ability',
    sourceCharacterId: characterId,
    sourcePlayerId: null,
    expires: 'never',
  };
}

/** Who a character chose on the night before (to stop them choosing the same player twice). */
export function chosenLastNight(state: GameState, stepId: string, night: number): PlayerId | null {
  const step = state.completedSteps.find(
    (s) => s.night === night - 1 && s.stepId === stepId && s.result.kind === 'choice',
  );
  return step?.result.kind === 'choice' ? (step.result.playerIds[0] ?? null) : null;
}

/**
 * "You start knowing a good player & their character. If the Demon kills them, you die too."
 * ★ The grandchild (any good Townsfolk or Outsider) is chosen at this step.
 */
export const grandmother: CharacterModule = {
  id: 'grandmother',
  wakes: ({ state, player, night }) =>
    night === firstNightWith(player) && hasAbility(state, player.id),
  firstNight: {
    kind: 'players',
    prompt: 'This is your grandchild',
    count: 1,
    showCharacters: true,
    canPick: (ctx, id) => {
      const p = ctx.state.players[id]!;
      const team = characterOf(p)?.team;
      return (
        !ctx.sober ||
        (id !== ctx.actor.id &&
          alignmentOf(p) === 'good' &&
          (team === 'townsfolk' || team === 'outsider'))
      );
    },
    notices: () => [
      {
        tone: 'info',
        text: 'Choose the grandchild on the grimoire: any good Townsfolk or Outsider (your call). They see that player and their character. If the Demon kills the grandchild, the Grandmother dies too.',
      },
    ],
    answer: (ctx) => ({
      truth: null,
      options: [],
      ...(!ctx.sober && {
        note: "They're drunk or poisoned: any player and character is your call.",
      }),
    }),
  },
};

/**
 * "Each night, choose an alive player: either you or they are drunk until dusk. You can't
 * die." ★ Who is drunk (choosing themself: the Sailor).
 */
export const sailor: CharacterModule = {
  id: 'sailor',
  night: {
    kind: 'choose',
    prompt: 'Choose an alive player: either you or they are drunk until dusk.',
    count: 1,
    allowSelf: true,
    canChoose: (ctx, id) => appearsAlive(ctx.state.players[id]!),
    chooseHint: 'Only living players.',
    decisions(ctx, [target]) {
      if (!ctx.sober || target === ctx.actor.id) return [];
      const chosen = ctx.state.players[target!]!;
      const good = characterOf(chosen)?.team === 'townsfolk';
      return [
        {
          id: 'drunk',
          question: `Who is drunk until dusk? (Usually ${good ? `${chosen.name}, a Townsfolk` : `the Sailor, since ${chosen.name} isn't a Townsfolk`}.)`,
          options: [
            { value: chosen.id, label: `${chosen.name} (${characterSummary(chosen)})` },
            { value: ctx.actor.id, label: `${ctx.actor.name} (the Sailor)` },
          ],
        },
      ];
    },
    resolve(ctx, [target], answers) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      const drunk = target === ctx.actor.id ? ctx.actor.id : answers.drunk;
      if (!drunk) return { summary: '', events: [] };
      return {
        summary: `${ctx.label(drunk)} is drunk until dusk.${drunk === ctx.actor.id ? ' While drunk, the Sailor can die.' : ''}`,
        events: [reminderFromActor(ctx, drunk, 'Drunk', 'dusk')],
      };
    },
  },
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) =>
    ctx.sober
      ? [
          {
            tone: 'info',
            parts: note`${who(ctx.player)} ${strong("can't die")}, even if executed.`,
          },
        ]
      : [],
};

/**
 * "Each night, choose 2 alive players (not yourself): you learn how many woke tonight due to
 * their ability."
 */
export const chambermaid: CharacterModule = {
  id: 'chambermaid',
  wakes: ({ state, player }) =>
    hasAbility(state, player.id) &&
    seatedPlayers(state).filter((p) => p.id !== player.id && appearsAlive(p)).length >= 2,
  night: {
    kind: 'choose',
    prompt:
      'Choose 2 alive players (not yourself): you learn how many woke tonight because of their ability.',
    count: 2,
    allowSelf: false,
    givesInfo: true,
    canChoose: (ctx, id) => appearsAlive(ctx.state.players[id]!),
    chooseHint: 'Only living players, not yourself.',
    resolve(ctx, choices) {
      const woke = wokeTonight(ctx.state, ctx.night);
      // The Mathematician's turn comes later, but already counts for the Chambermaid.
      const later = choices.filter((id) => {
        const player = ctx.state.players[id]!;
        return (
          actsAs(player) === 'mathematician' &&
          hasAbility(ctx.state, id) &&
          !woke.has(id) &&
          !ctx.state.completedSteps.some(
            (s) => s.night === ctx.night && s.stepId === stepIdOf(player, 'mathematician'),
          )
        );
      });
      for (const id of later) woke.add(id);
      const who = choices.filter((id) => woke.has(id));
      return {
        summary: `${ctx.actor.name} chose ${choices.map(ctx.label).join(' and ')}. Count for waking tonight: ${who.length > 0 ? who.map(ctx.label).join(' and ') : 'neither'}. ${later.length ? 'The Mathematician counts even though they wake later.' : "If you skipped someone's step, they didn't wake."}`,
        events: [],
        number: {
          ...inform(ctx, { truth: who.length, options: [] }, numberSuggestions(2)),
          max: 2,
        },
      };
    },
  },
};

/**
 * "Each night*, choose a player (different to last night): the Demon, if chosen, learns who
 * you are then doesn't wake tonight."
 */
export const exorcist: CharacterModule = {
  id: 'exorcist',
  night: {
    kind: 'choose',
    prompt: 'Choose a player (not the one you chose last night).',
    count: 1,
    allowSelf: true,
    canChoose: (ctx, id) =>
      id !== chosenLastNight(ctx.state, stepIdOf(ctx.actor, 'exorcist'), ctx.night),
    chooseHint: "You can't choose the same player as last night.",
    notices(ctx) {
      const last = chosenLastNight(ctx.state, stepIdOf(ctx.actor, 'exorcist'), ctx.night);
      return last
        ? [{ tone: 'info', text: `Last night they chose ${ctx.label(last)}: not allowed tonight.` }]
        : [];
    },
    resolve(ctx, [targetId]) {
      const target = ctx.state.players[targetId!]!;
      if (characterOf(target)?.team !== 'demon') {
        return { summary: `${ctx.label(target.id)} isn't the Demon: nothing happens.`, events: [] };
      }
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      return {
        summary: `${ctx.label(target.id)} is the Demon: they're woken next to learn who the Exorcist is, and don't wake to attack tonight.`,
        events: [],
      };
    },
  },
};

/**
 * "Each night*, choose 2 players: they can't die tonight, but 1 is drunk until dusk." ★ Which
 * one is drunk.
 */
export const innkeeper: CharacterModule = {
  id: 'innkeeper',
  night: {
    kind: 'choose',
    prompt: "Choose 2 players: they can't die tonight, but 1 of them is drunk until dusk.",
    count: 2,
    allowSelf: true,
    decisions(ctx, choices) {
      if (!ctx.sober) return [];
      return [
        {
          id: 'drunk',
          question: 'Which of them is drunk until dusk? (Your call.)',
          options: choices.map((id) => ({
            value: id,
            label: `${ctx.state.players[id]!.name} (${characterSummary(ctx.state.players[id]!)})`,
          })),
        },
      ];
    },
    resolve(ctx, choices, answers) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      const events: GameEvent[] = choices.map((id) => reminderFromActor(ctx, id, 'Safe', 'dawn'));
      if (answers.drunk) events.push(reminderFromActor(ctx, answers.drunk, 'Drunk', 'dusk'));
      return {
        summary:
          answers.drunk === ctx.actor.id && !ctx.trueInfo
            ? `${ctx.label(ctx.actor.id)} is drunk until dusk. Neither player is protected by the Innkeeper tonight.`
            : `${choices.map(ctx.label).join(' and ')} can't die tonight.${answers.drunk ? ` ${ctx.label(answers.drunk)} is drunk until dusk.` : ''}`,
        events,
      };
    },
  },
};

/** "Each night*, choose a player & guess their character: if you guess wrong, you die." */
export const gambler: CharacterModule = {
  id: 'gambler',
  night: {
    kind: 'choose',
    prompt: 'Choose a player, then guess their character. If you guess wrong, you die.',
    count: 1,
    allowSelf: true,
    character: { prompt: 'Guess their character.', choices: (ctx) => characterChoices(ctx.state) },
    decisions(ctx, [targetId], answers, guess) {
      if (!ctx.sober || !guess) return [];
      const target = ctx.state.players[targetId!]!;
      const asked: Decision[] =
        registersAs(target, guess, ctx.state) === 'maybe' && target.characterId !== guess
          ? [
              {
                id: 'register',
                question: `Does ${target.name} (${characterSummary(target)}) register as the ${getCharacter(guess).name}?`,
                options: YES_NO,
              },
            ]
          : [];
      if (!allAnswered(asked, answers)) return asked;
      const right = target.characterId === guess || answers.register === 'yes';
      return right
        ? asked
        : [...asked, ...killPlayer(ctx.state, ctx.actor.id, 'other', answers, ctx.newId).decisions];
    },
    resolve(ctx, [targetId], answers, guess) {
      const target = ctx.state.players[targetId!]!;
      const name = guess ? getCharacter(guess).name : '?';
      if (!ctx.sober)
        return { summary: `${noEffect(ctx)} (They guessed the ${name}.)`, events: [] };
      const right = target.characterId === guess || answers.register === 'yes';
      if (right) {
        return {
          summary: `${ctx.label(target.id)} is the ${name}: right, nothing happens.`,
          events: [],
        };
      }
      const kill = killPlayer(ctx.state, ctx.actor.id, 'other', answers, ctx.newId);
      return {
        summary: `${ctx.label(target.id)} isn't the ${name} (they're the ${characterSummary(target)}): wrong. ${kill.lines.map((l) => l.text).join(' ')}`,
        events: kill.events,
      };
    },
  },
};

/**
 * "Each day, you may make a public statement. Tonight, if it was true, a player dies." ★ You
 * judge the statement (the Day screen toggle) and choose who dies.
 */
export const gossip: CharacterModule = {
  id: 'gossip',
  wakes: ({ state, player, night }) =>
    night > 1 && hasAbility(state, player.id) && state.dayFlags[night - 1]?.gossipTrue === true,
  night: {
    kind: 'decide',
    notices: (ctx) => [
      {
        tone: 'info',
        text: ctx.sober
          ? "You marked the Gossip's statement today as true: choose a player who dies (anyone). The Gossip doesn't wake."
          : "You marked the Gossip's statement as true, but the Gossip is drunk or poisoned tonight: nobody dies.",
      },
    ],
    decisions(ctx, answers) {
      if (!ctx.sober) return [];
      const victim: Decision = {
        id: 'victim',
        pick: 'player',
        question: 'Who dies? (Your call.)',
        options: alivePlayers(ctx.state).map((p) => ({
          value: p.id,
          label: `${p.name} (${characterSummary(p)})`,
        })),
      };
      if (!allAnswered([victim], answers)) return [victim];
      return [
        victim,
        ...killPlayer(ctx.state, answers.victim!, 'other', answers, ctx.newId).decisions,
      ];
    },
    resolve(ctx, answers) {
      if (!ctx.sober || !answers.victim) return { summary: 'Nobody dies.', events: [] };
      const kill = killPlayer(ctx.state, answers.victim, 'other', answers, ctx.newId);
      return { summary: kill.lines.map((l) => l.text).join(' '), events: kill.events };
    },
  },
  dayNotices: (ctx) => [
    {
      tone: 'info',
      parts: note`If ${ctx.subject} makes a public statement that's true, tap "The Gossip's statement was true": someone dies tonight.`,
    },
  ],
};

/**
 * "Once per game, at night, choose a character: they are drunk for 3 nights & 3 days." Used
 * up even if that character isn't in play.
 */
export const courtier: CharacterModule = {
  id: 'courtier',
  wakes: ({ state, player }) =>
    hasAbility(state, player.id) && !abilityUsed(state, player.id, 'courtier'),
  night: {
    kind: 'choose',
    prompt: 'You may choose a character: they are drunk for 3 nights and 3 days.',
    count: 0,
    allowSelf: false,
    optional: true,
    character: {
      prompt: 'Choose a character.',
      choices: (ctx) => gameScript(ctx.state).characterIds,
    },
    resolve(ctx, _choices, _answers, characterId) {
      if (!characterId) return { summary: 'No character chosen.', events: [] };
      const name = getCharacter(characterId).name;
      const events: GameEvent[] = [usedUp(ctx.newId, ctx.actor.id, 'courtier')];
      if (!ctx.sober) return { summary: `${noEffect(ctx)} It's used up.`, events };
      const holders = seatedPlayers(ctx.state).filter((p) => p.characterId === characterId);
      for (const holder of holders) {
        events.push({
          type: 'ReminderAdded',
          reminderId: ctx.newId(),
          playerId: holder.id,
          label: 'Drunk',
          sourceCharacterId: 'courtier',
          sourcePlayerId: ctx.actor.id,
          expires: 'never',
          untilNight: ctx.night + 3,
        });
      }
      return {
        summary:
          holders.length > 0
            ? `${holders.map((h) => ctx.label(h.id)).join(' and ')}, the ${name}, is drunk for 3 nights and 3 days (until dusk on night ${ctx.night + 3}).`
            : `Nobody is the ${name}: nothing happens, but it's used up.`,
        events,
      };
    },
  },
};

/**
 * "Once per game, at night*, choose a dead player: if they are a Townsfolk, they are
 * resurrected." Used up either way.
 */
export const professor: CharacterModule = {
  id: 'professor',
  wakes: ({ state, player, night }) =>
    night > 1 && hasAbility(state, player.id) && !abilityUsed(state, player.id, 'professor'),
  night: {
    kind: 'choose',
    prompt: 'You may choose a dead player: if they are a Townsfolk, they come back to life.',
    count: 1,
    allowSelf: false,
    optional: true,
    canChoose: (ctx, id) => !appearsAlive(ctx.state.players[id]!),
    chooseHint: 'Only dead players.',
    decisions(ctx, [targetId]) {
      const target = ctx.state.players[targetId!]!;
      return ctx.sober && registersAsTeam(target, 'townsfolk', ctx.state) === 'maybe'
        ? [
            {
              id: 'register',
              question: `Does ${target.name} (${characterSummary(target)}) register as a Townsfolk?`,
              options: YES_NO,
            },
          ]
        : [];
    },
    resolve(ctx, [targetId], answers) {
      const target = ctx.state.players[targetId!]!;
      const events: GameEvent[] = [usedUp(ctx.newId, ctx.actor.id, 'professor')];
      if (!ctx.sober) return { summary: `${noEffect(ctx)} It's used up.`, events };
      const townsfolk =
        registersAsTeam(target, 'townsfolk', ctx.state) === 'yes' || answers.register === 'yes';
      if (!townsfolk) {
        return {
          summary: `${ctx.label(target.id)} isn't a Townsfolk: nothing happens, and it's used up.`,
          events,
        };
      }
      return {
        summary: `${ctx.label(target.id)}, the ${characterSummary(target)}, comes back to life with their ability. At dawn, say they're alive again (not why).`,
        events: [...events, ...resurrect(ctx.state, target.id, 'professor')],
      };
    },
  },
};

/** A player comes back to life and regains their ability (even a used once-per-game one). */
export function resurrect(state: GameState, playerId: PlayerId, cause: string): GameEvent[] {
  return [
    { type: 'PlayerResurrected', playerId, cause },
    ...state.reminders
      .filter(
        (r) =>
          r.playerId === playerId && r.label === 'No Ability' && r.sourceCharacterId !== 'fibbin',
      )
      .map((r): GameEvent => ({ type: 'ReminderRemoved', reminderId: r.id })),
  ];
}

/**
 * "When a Minion dies by execution, all other players (except Travellers) are drunk until dusk
 * tomorrow." (See resolution/kill.ts.)
 */
export const minstrel: CharacterModule = {
  id: 'minstrel',
  dayNotices(ctx) {
    const active = remindersOn(ctx.state, ctx.player.id).some(
      (r) => r.label === 'Everyone Is Drunk',
    );
    if (active) {
      return [
        {
          tone: 'warning',
          parts: note`${strong('Everyone but ', who(ctx.player), ' is drunk')} until dusk (not Travellers).`,
        },
      ];
    }
    const minions = alivePlayers(ctx.state).filter((p) => characterOf(p)?.team === 'minion');
    return ctx.sober && minions.length > 0 && !ctx.executionToday
      ? [
          {
            tone: 'info',
            parts: note`If ${listOf(minions, ' or ')} is executed and dies, ${strong('everyone but ', who(ctx.player), ' is drunk')} until dusk tomorrow (not Travellers).`,
            when: 'nominations' as const,
          },
        ]
      : [];
  },
};

/** "If both your alive neighbors are good, they can't die." */
export const tealady: CharacterModule = {
  id: 'tealady',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    const protectedNow = alivePlayers(ctx.state).filter(
      (p) => teaLadyFor(ctx.state, p.id)?.id === ctx.player.id,
    );
    return protectedNow.length > 0
      ? [
          {
            tone: 'info',
            parts: note`${listOf(protectedNow)} ${strong("can't die")}, even if executed (${who(ctx.player)}'s good neighbours).`,
          },
        ]
      : [];
  },
};

/** "Executed good players might not die." ★ Asked when a good player is executed. */
export const pacifist: CharacterModule = {
  id: 'pacifist',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) =>
    ctx.sober
      ? [
          {
            tone: 'info',
            parts: note`If a good player is executed, you decide whether they die (${who(ctx.player)}).`,
          },
        ]
      : [],
};

/** "The 1st time you die, you don't." */
export const fool: CharacterModule = {
  id: 'fool',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) =>
    ctx.sober && !abilityUsed(ctx.state, ctx.player.id, 'fool')
      ? [
          {
            tone: 'info',
            parts: note`The first time ${who(ctx.player)} dies, even by execution, ${strong("they don't")}.`,
          },
        ]
      : [],
};
