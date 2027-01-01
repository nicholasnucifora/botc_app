import { revolutionaryChange } from '../characters/storyteller/revolutionary';
import { changeInstructions } from '../selectors/storyteller';
import { ivoryBlocks } from '../characters/storyteller/spiritOfIvory';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import type { Answers, Decision, Line } from '../resolution/decisions';
import { samePhase } from '../selectors/life';
import { alignmentOf, isThe } from '../selectors/players';
import { abilityOf, abilityWorks, hasAbility } from '../selectors/status';
import type { NightContext } from './behaviour';

function available(state: GameState, actor: PlayerState, id: string) {
  const p = state.players[id];
  return (
    p &&
    abilityOf(state, p) === 'goon' &&
    id !== actor.id &&
    hasAbility(state, id) &&
    abilityWorks(state, id) &&
    !state.reminders.some(
      (r) =>
        r.sourceCharacterId === 'goon' &&
        r.sourcePlayerId === id &&
        r.label === 'Drunk' &&
        samePhase(r.phase, state.phase),
    )
  );
}

/** For previews that only need to know whether a Goon could interfere. */
export function goonTrigger(
  { state, actor }: Pick<NightContext, 'state' | 'actor'>,
  choices: readonly PlayerId[],
) {
  const at = choices.findIndex((id) => available(state, actor, id));
  return at < 0 ? null : { goon: state.players[choices[at]!]!, at };
}

/** Resolve one set of simultaneous choices, or one hit in an ordered attack.
 * Each Goon gets their own first choice, even when the chooser is already drunk. */
export function goonEffects(ctx: NightContext, targets: readonly string[], answers: Answers) {
  const decisions: Decision[] = [],
    events: GameEvent[] = [],
    lines: Line[] = [];
  const result = { decisions, events, lines, blocked: false };
  const assassin = abilityOf(ctx.state, ctx.actor) === 'assassin';
  let state = ctx.state;
  for (const id of new Set(targets)) {
    if (!available(state, ctx.actor, id)) continue;
    const goon = state.players[id]!;
    const actor = state.players[ctx.actor.id]!;
    const side = alignmentOf(actor);
    const became = state.characterChanges.findLast((c) => c.playerId === id);
    const pitHagBlocked =
      became?.to === 'goon' && became.cause === 'pithag' && became.wasEvil && side === 'good';
    const key = decisions.length ? 'revolutionary-' + id : 'revolutionary';
    const pair =
      side && !pitHagBlocked
        ? revolutionaryChange(state, goon, side, { ...answers, revolutionary: answers[key] ?? '' })
        : null;
    if (pair) {
      decisions.push({ ...pair.decision, id: key });
      if (!pair.decision.options.some((o) => o.value === answers[key])) return result;
      if (!pair.change) {
        events.push(...pair.events);
        lines.push({ tone: 'info', text: pair.text });
        continue;
      }
    }
    const full = side === 'evil' && ivoryBlocks(state, goon);
    const changes = side && !full && !pitHagBlocked && side !== alignmentOf(goon);
    const effects: GameEvent[] = [
      {
        type: 'ReminderAdded',
        reminderId: ctx.newId(),
        playerId: actor.id,
        label: 'Drunk',
        sourceCharacterId: 'goon',
        sourcePlayerId: id,
        expires: 'dusk',
      },
    ];
    if (changes)
      effects.push({
        type: 'AlignmentChanged',
        playerId: id,
        alignment: side,
        cause: 'goon',
        showTeam: true,
      });
    if (full) effects.push({ type: 'TeamChangeBlocked', source: 'spiritofivory', playerIds: [id] });
    if (pair) effects.push(...pair.events);
    events.push(...effects);
    state = effects.reduce(applyEvent, state);
    if (!ctx.trueInfo && !assassin) result.blocked = true;
    const turned = pair
      ? pair.text
      : full
        ? `Spirit of Ivory · The evil team is full, so ${goon.name} stays good.`
        : pitHagBlocked
          ? `The Pit-Hag made ${goon.name} an evil Goon, so this ability can't turn them good.`
          : changes
            ? `${goon.name} turns ${side}. ${changeInstructions(state, `Next, signal thumbs ${side === 'evil' ? 'down' : 'up'} on their private turn.`)}`
            : '';
    const effect = ctx.trueInfo
      ? `${actor.name} stays sober.`
      : assassin && ctx.sober
        ? 'The Goon cannot stop this Assassin attack.'
        : `${actor.name} is drunk until dusk. Their ability fails from this choice on.`;
    lines.push({
      tone: 'warning',
      text: `${ctx.label(id)} ${isThe(goon, 'goon')}, chosen first tonight. ${effect} ${turned}`.trim(),
    });
  }
  return result;
}
