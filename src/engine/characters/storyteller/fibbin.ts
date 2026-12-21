import { findCharacter } from '../../../data/characters';
import type { GameEvent, StepResult } from '../../model/events';
import type { GameState, PlayerState } from '../../model/state';
import type { NightBehaviour, NightContext } from '../../night/behaviour';
import { goonTrigger } from '../../night/choice';
import { alignmentOf } from '../../selectors/players';
import {
  abilityOf,
  abilityStatus,
  abilityUsed,
  abilityWorks,
  hasAbility,
  vortoxWorks,
} from '../../selectors/status';
import { fibbinUse, hasStorytellerCharacter } from '../../selectors/storyteller';

/** Check the actual team at the time the information is given, including gained abilities.
 * Don't spend a one-off use on already arbitrary or compulsory misinformation. */
export function canUseFibbin(state: GameState, player: PlayerState) {
  if (
    !hasStorytellerCharacter(state, 'fibbin') ||
    fibbinUse(state) ||
    alignmentOf(player) !== 'good' ||
    !abilityWorks(state, player.id) ||
    abilityStatus(state, player.id).soberAndHealthy
  )
    return false;
  const ability = abilityOf(state, player);
  if (
    !ability ||
    (player.gainedAbility && player.gainedAbility !== ability) ||
    (findCharacter(ability)?.team === 'townsfolk' && vortoxWorks(state))
  )
    return false;
  if (state.phase.kind === 'night') return true;
  if (state.phase.kind !== 'day' || !hasAbility(state, player.id)) return false;
  const day = state.phase.day;
  if (ability === 'savant')
    return !state.savantVisits.some((v) => v.savantId === player.id && v.day === day);
  return ability === 'artist' && !abilityUsed(state, player.id, 'artist');
}

export function fibbinAtNight(
  ctx: NightContext,
  step: NightBehaviour | undefined,
  choices: readonly string[],
) {
  if (
    !step ||
    !ctx.sober ||
    ctx.state.phase.kind !== 'night' ||
    !canUseFibbin(ctx.state, ctx.actor)
  )
    return false;
  if (step.kind === 'choose')
    return !!step.givesInfo && choices.length > 0 && !goonTrigger(ctx, choices);
  return ['number', 'yesno', 'players', 'character', 'oneOfTwo'].includes(step.kind);
}

/** Commit alongside the answer, so undoing or skipping the step leaves the use available. */
export function spendFibbin(
  state: GameState,
  player: PlayerState,
  newId: () => string,
): GameEvent[] {
  if (!canUseFibbin(state, player)) return [];
  return [
    {
      type: 'ReminderAdded',
      reminderId: newId(),
      playerId: player.id,
      label: 'No Ability',
      sourceCharacterId: 'fibbin',
      sourcePlayerId: null,
      expires: 'never',
    },
  ];
}

export function fibbinForAnswer(ctx: NightContext | undefined, result: StepResult): GameEvent[] {
  if (
    !ctx?.fibbin ||
    !['number', 'yesno', 'players', 'character', 'oneOfTwo', 'pair'].includes(result.kind)
  )
    return [];
  return spendFibbin(ctx.state, ctx.actor, ctx.newId);
}
