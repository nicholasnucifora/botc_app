import type { GameEvent } from '../../model/events';
import { characterAnswer } from '../../night/characterInfo';
import { noEffect } from '../../night/effects';
import { detectWin } from '../../resolution/wins';
import { isDemon } from '../../resolution/death';
import { killPlayer } from '../../resolution/kill';
import type { GameState } from '../../model/state';
import { allAnswered, YES_NO, type Decision } from '../../resolution/decisions';
import { applyEvent } from '../../reducer';
import { characterSummary, seatedPlayers } from '../../selectors/players';
import { abilityUsed, hasAbility } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { note, strong, who } from '../../day/note';
import { hasLeft, butcherTurn } from '../../day/nominations';

/**
 * "Each night, until dusk, 1) a player becomes sober, healthy & gets true info, or 2) their
 * ability works twice. They learn which." ★ The Storyteller chooses both; the player is woken
 * and told straight after.
 */
export const barista: CharacterModule = {
  id: 'barista',
  night: {
    kind: 'decide',
    decisions: (ctx) => [
      {
        id: 'who',
        pick: 'player',
        question: 'Who does the Barista help tonight?',
        options: seatedPlayers(ctx.state)
          .filter((p) => !hasLeft(ctx.state, p.id))
          .map((p) => ({ value: p.id, label: `${p.name} (${characterSummary(p)})` })),
      },
      {
        id: 'what',
        question: 'How?',
        options: [
          { value: 'sober', label: 'Sober, healthy and true info until dusk' },
          { value: 'twice', label: 'Their ability works twice' },
        ],
      },
    ],
    resolve(ctx, answers) {
      const who = answers.who;
      if (!who) return { summary: '', events: [] };
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      const twice = answers.what === 'twice';
      return {
        summary: twice
          ? `${ctx.label(who)}'s ability works twice until dusk: if it acts at night, they're woken again for a second go. They're told next.`
          : `${ctx.label(who)} is sober and healthy and gets true info until dusk. They're told next.`,
        events: [
          {
            type: 'ReminderAdded',
            reminderId: ctx.newId(),
            playerId: who,
            label: twice ? 'Acts Twice' : 'Sober & Healthy',
            sourceCharacterId: 'barista',
            sourcePlayerId: ctx.actor.id,
            expires: 'dusk',
          },
        ],
      };
    },
  },
};

/**
 * "Each night*, choose a living player: if they agree, you learn their character, but you both
 * might die." ★ Whether they agree is theirs; whether both die is the Storyteller's.
 */
export const harlot: CharacterModule = {
  id: 'harlot',
  night: {
    kind: 'choose',
    prompt: 'Choose a living player.',
    count: 1,
    allowSelf: false,
    canChoose: (ctx, id) => ctx.state.players[id]!.alive,
    chooseHint: 'Only living players.',
    decisions(ctx, [target], answers) {
      if (!ctx.sober) return [];
      const name = ctx.state.players[target!]?.name ?? '?';
      const asked: Decision[] = [
        {
          id: 'agree',
          question: `Does ${name} agree to show the Harlot their character?`,
          options: YES_NO,
          // They're shown the Harlot's token, never who the Harlot is.
          ask: {
            playerId: target!,
            characterId: 'harlot',
            caption: 'This character selected you',
            question: 'Will you let them learn your character? If you do, you might both die.',
          },
        },
      ];
      if (!allAnswered(asked, answers) || answers.agree !== 'yes') return asked;
      asked.push({
        id: 'die',
        question: isDemon(ctx.state.players[target!]!)
          ? 'Do they both die? Avoid ending the game by killing the Demon for agreeing to reveal.'
          : 'Do they both die? (Your call.)',
        options: YES_NO,
      });
      if (!allAnswered(asked, answers) || answers.die !== 'yes') return asked;
      return [...asked, ...bothDie(ctx.state, ctx.actor.id, target!, answers, ctx.newId).decisions];
    },
    resolve(ctx, [targetId], answers) {
      if (!ctx.sober)
        return {
          summary: noEffect(ctx) + ' Leave the chosen player asleep. Nobody dies.',
          events: [],
        };
      const target = ctx.state.players[targetId!]!;
      if (answers.agree !== 'yes') {
        return { summary: `${target.name} doesn't agree: nothing happens.`, events: [] };
      }
      const died =
        answers.die === 'yes'
          ? bothDie(ctx.state, ctx.actor.id, target.id, answers, ctx.newId)
          : null;
      return {
        summary: `${target.name} agrees: the Harlot learns they're the ${characterSummary(target)}.${died ? ` ${died.lines.join(' ')}` : ''}`,
        events: died?.events ?? [],
        character: characterAnswer(ctx, target),
      };
    },
  },
};

/** The Harlot and their chosen player both die, plus what follows. */
function bothDie(
  state: GameState,
  harlotId: string,
  targetId: string,
  answers: Readonly<Record<string, string>>,
  newId: () => string,
) {
  const events: GameEvent[] = [];
  const lines: string[] = [];
  const decisions: Decision[] = [];
  let current = state;
  for (const id of [targetId, harlotId]) {
    if (!current.players[id]?.alive) continue;
    const kill = killPlayer(current, id, 'other', answers, newId);
    decisions.push(...kill.decisions);
    if (!allAnswered(kill.decisions, answers)) break;
    events.push(...kill.events);
    lines.push(...kill.lines.map((l) => l.text));
    current = kill.events.reduce(applyEvent, current);
    if (detectWin(current)) break;
  }
  return { events, lines, decisions };
}

/**
 * "Once per game, at night*, choose a dead player: they regain their ability until dusk." If
 * it acts at night, they wake at their usual time (one they "start knowing" is run again, straight
 * after). One they've used can be used again. If the Bone Collector dies, it's gone.
 */
export const bonecollector: CharacterModule = {
  id: 'bonecollector',
  wakes: ({ state, player, night }) =>
    night > 1 && hasAbility(state, player.id) && !abilityUsed(state, player.id, 'bonecollector'),
  night: {
    kind: 'choose',
    prompt: 'You may choose a dead player: they regain their ability until dusk.',
    count: 1,
    allowSelf: false,
    optional: true,
    canChoose: (ctx, id) => !ctx.state.players[id]!.alive && !hasLeft(ctx.state, id),
    chooseHint: 'Only dead players.',
    resolve(ctx, [targetId]) {
      const target = ctx.state.players[targetId!]!;
      const events: GameEvent[] = [
        {
          type: 'ReminderAdded',
          reminderId: ctx.newId(),
          playerId: ctx.actor.id,
          label: 'No Ability',
          sourceCharacterId: 'bonecollector',
          sourcePlayerId: null,
          expires: 'never',
        },
      ];
      if (!ctx.sober) return { summary: `${noEffect(ctx)} It's used up.`, events };
      // Theirs until dusk, or until the Bone Collector dies.
      events.push({
        type: 'ReminderAdded',
        reminderId: ctx.newId(),
        playerId: target.id,
        label: 'Has Ability',
        sourceCharacterId: 'bonecollector',
        sourcePlayerId: ctx.actor.id,
        expires: 'dusk',
      });
      return {
        summary: `${ctx.label(target.id)}, the ${characterSummary(target)}, has their ability until dusk, even if they've used it before (they wake later tonight if it acts at night). If the Bone Collector dies, they lose it.`,
        events,
      };
    },
  },
};

/** "Each day, after the 1st execution, you may nominate again." */
export const butcher: CharacterModule = {
  id: 'butcher',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) => {
    const turn = butcherTurn(ctx.state);
    if (turn?.player.id !== ctx.player.id || turn.nomination) return [];
    return [
      {
        tone: 'info',
        parts: note`${who(ctx.player)} may nominate again, even someone nominated earlier. ${strong('Count this vote separately.')}`,
      },
    ];
  },
};

/** "If you were funny today, you cannot die by exile." Asked when they're exiled. */
export const deviant: CharacterModule = {
  id: 'deviant',
  dayNotices: ({ player, impaired }) =>
    player.alive
      ? [
          {
            tone: impaired ? 'warning' : 'info',
            parts: impaired
              ? note`${impaired}. Being funny won’t prevent exile.`
              : note`If ${who(player)} was funny today, they survive exile. You decide.`,
          },
        ]
      : [],
};
