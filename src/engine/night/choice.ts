import type { GameEvent } from '../model/events';
import type { PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import type { Answers, Decision } from '../resolution/decisions';
import { samePhase } from '../selectors/life';
import { alignmentOf } from '../selectors/players';
import { abilityWorks } from '../selectors/status';
import type { ChoiceOutcome, NightBehaviour, NightContext } from './behaviour';

type ChooseBehaviour = Extract<NightBehaviour, { kind: 'choose' }>;

/**
 * The Goon (BMR rules §1.5): the first player tonight to choose them with their own ability is
 * drunk until dusk, and the Goon turns to their alignment. Null if this choice doesn't do that.
 */
export function goonTrigger(
  ctx: NightContext,
  choices: readonly PlayerId[],
): { goon: PlayerState; at: number } | null {
  const { state, actor } = ctx;
  // The Lunatic has no real ability to choose with.
  if (actor.characterId === 'lunatic') return null;
  const at = choices.findIndex((id) => state.players[id]?.characterId === 'goon');
  if (at < 0) return null;
  const goon = state.players[choices[at]!]!;
  if (goon.id === actor.id || !goon.alive || !abilityWorks(state, goon.id)) return null;
  const tonight = state.phase;
  const alreadyTonight = state.reminders.some(
    (r) => r.sourceCharacterId === 'goon' && r.label === 'Drunk' && samePhase(r.phase, tonight),
  );
  return alreadyTonight ? null : { goon, at };
}

/**
 * The context the choice resolves with: if the Goon makes the chooser drunk, their ability
 * fails. For several attacks one after another (`sequential`), only those from the Goon on.
 */
function contextFor(
  ctx: NightContext,
  behaviour: ChooseBehaviour,
  choices: readonly PlayerId[],
): NightContext {
  const trigger = goonTrigger(ctx, choices);
  if (!trigger) return ctx;
  if (behaviour.sequential && trigger.at > 0) return { ...ctx, goonAt: trigger.at };
  return { ...ctx, sober: false };
}

/** The Storyteller's questions for a choice (Goon included). */
export function choiceDecisions(
  ctx: NightContext,
  behaviour: ChooseBehaviour,
  choices: PlayerId[],
  answers: Answers,
  picked: CharacterId | null,
): Decision[] {
  return behaviour.decisions?.(contextFor(ctx, behaviour, choices), choices, answers, picked) ?? [];
}

/** What a player's choice does, including the Goon's effect on the chooser. */
export function resolveChoice(
  ctx: NightContext,
  behaviour: ChooseBehaviour,
  choices: PlayerId[],
  answers: Answers,
  picked: CharacterId | null,
): ChoiceOutcome {
  const outcome = behaviour.resolve(contextFor(ctx, behaviour, choices), choices, answers, picked);
  const trigger = goonTrigger(ctx, choices);
  if (!trigger) return outcome;
  const { goon } = trigger;
  const side = alignmentOf(ctx.actor);
  const events: GameEvent[] = [
    {
      type: 'ReminderAdded',
      reminderId: ctx.newId(),
      playerId: ctx.actor.id,
      label: 'Drunk',
      sourceCharacterId: 'goon',
      sourcePlayerId: goon.id,
      expires: 'dusk',
    },
    ...(side && side !== alignmentOf(goon)
      ? [{ type: 'AlignmentChanged' as const, playerId: goon.id, alignment: side, cause: 'goon' }]
      : []),
  ];
  const turned = side && side !== alignmentOf(goon) ? ` ${goon.name} turns ${side}.` : '';
  return {
    ...outcome,
    summary: `${ctx.label(goon.id)} is the Goon, chosen first tonight: ${ctx.actor.name} is drunk until dusk, so their ability fails${behaviour.sequential && trigger.at > 0 ? ' from the Goon on' : ''}.${turned} ${outcome.summary}`,
    events: [...events, ...outcome.events],
  };
}
