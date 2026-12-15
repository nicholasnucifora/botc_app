import type { GameEvent } from '../model/events';
import type { ReminderExpiry } from '../model/state';
import type { PlayerId } from '../model/types';
import type { NightContext } from './behaviour';

/** A reminder placed by the waking character's ability (e.g. Poisoned, Master). */
export function reminderFromActor(
  ctx: NightContext,
  playerId: PlayerId,
  label: string,
  expires: ReminderExpiry,
): GameEvent {
  return {
    type: 'ReminderAdded',
    reminderId: ctx.newId(),
    playerId,
    label,
    // Whose ability it is: theirs, or one they gained (an Apprentice's Monk).
    sourceCharacterId: ctx.actor.gainedAbility ?? ctx.actor.characterId!,
    sourcePlayerId: ctx.actor.id,
    expires,
  };
}

/** Summary used when a drunk or poisoned player's choice has no effect. */
export function noEffect(ctx: NightContext): string {
  return `${ctx.actor.name}'s ability isn't working (drunk or poisoned), so this has no effect.`;
}
