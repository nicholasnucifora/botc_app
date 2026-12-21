import { listOf, named, note, who } from '../../day/note';
import type { GameEvent, StepResult } from '../../model/events';
import type { GameState } from '../../model/state';
import { alignmentScenarios, countAnswer } from '../../night/scenarios';
import { playerLabel } from '../../selectors/players';
import { hasStorytellerCharacter } from '../../selectors/storyteller';
import type { CharacterModule } from '../types';

type Visitors = Extract<GameEvent, { type: 'DuchessVisitorsSet' }>;
type Numbers = Extract<StepResult, { kind: 'duchess' }>;

/** Dying doesn't remove a visitor. Leaving the game does. A departure is not a vote
 * to accept the first three remaining volunteers. The table can agree again by day. */
export function duchessGroup(state: GameState, day: number) {
  const saved = state.duchess?.day === day ? state.duchess : null;
  const visitorIds = state.seating.filter((id) => saved?.visitorIds.includes(id));
  const changed = !!saved && visitorIds.length !== saved.visitorIds.length;
  const ready = visitorIds.length === 3 && !changed;
  const falseInfoId = ready ? (saved?.falseInfoId ?? null) : null;
  const status = changed
    ? 'Someone left the game. Agree on the group again before dusk.'
    : ready
      ? 'Three visitors agreed.'
      : visitorIds.length === 0
        ? 'Ask for a show of hands. Exactly three must agree by dusk or nobody visits. Dead players can join.'
        : visitorIds.length < 3
          ? 'Too few. Nobody visits unless exactly three agree by dusk.'
          : 'Too many. Nobody visits unless the group settles on three by dusk.';
  return { visitorIds, ready, falseInfoId, changed, status };
}

export function changeVolunteers(state: GameState, playerId?: string): Visitors {
  const group = duchessGroup(state, state.phase.kind === 'day' ? state.phase.day : 0);
  const ids = group.visitorIds;
  const visitorIds = !playerId
    ? ids
    : ids.includes(playerId)
      ? ids.filter((id) => id !== playerId)
      : [...ids, playerId];
  return { type: 'DuchessVisitorsSet', visitorIds, falseInfoId: null };
}

export const duchess: CharacterModule = {
  id: 'duchess',
  tableNotices(state) {
    if (state.phase.kind !== 'day') return [];
    const group = duchessGroup(state, state.phase.day);
    const { visitorIds, falseInfoId, ready } = group;
    const parts = ready
      ? note`${named('duchess')} · ${listOf(visitorIds)} visit tonight. ${falseInfoId ? note`Give ${who(falseInfoId)} the wrong number.` : 'Choose one visitor for false info before waking anyone.'}`
      : note`${named('duchess')} · ${group.status}`;
    return [
      {
        tone: !ready && visitorIds.length ? 'warning' : 'info',
        parts,
        act: {
          kind: 'duchess',
          label: visitorIds.length ? `Review visitors (${visitorIds.length})` : 'Record visitors',
        },
      },
    ];
  },
};

/** Work out the possible counts at the Duchess's official night slot. The Storyteller
 * decides registration once for the whole group, the recipient and the false number. */
export function duchessChoices(
  state: GameState,
  night: number,
  choice: { falseInfoId?: string; evil?: string; wrong?: string } = {},
) {
  if (night < 2 || !hasStorytellerCharacter(state, 'duchess')) return null;
  const group = duchessGroup(state, night - 1);
  if (!group.ready) return null;
  const { visitorIds } = group;
  const people = visitorIds.map((id) => state.players[id]!);
  const scenarios = alignmentScenarios(state, people, (id) => playerLabel(state, id));
  const counts = countAnswer(scenarios, (evil) => evil.size);
  const options = [{ value: counts.truth!, reason: 'Actual alignments' }, ...counts.options];
  const evil =
    options.length === 1
      ? counts.truth
      : (options.find((o) => String(o.value) === choice.evil)?.value ?? null);
  const recipient = choice.falseInfoId ?? group.falseInfoId;
  const falseInfoId = recipient && visitorIds.includes(recipient) ? recipient : null;
  const numbers = [0, 1, 2, 3];
  const wrong = numbers.find((n) => String(n) === choice.wrong && n !== evil);
  const result: Numbers | null =
    evil !== null && falseInfoId && wrong !== undefined
      ? { kind: 'duchess', visitorIds, falseInfoId, evil, wrong }
      : null;
  return { visitorIds, options, evil, falseInfoId, numbers, wrong, result };
}

export function duchessDeliveries(result: Numbers) {
  return result.visitorIds.map((id, index) => ({
    id,
    stepId: `duchess-visit-${index + 1}`,
    number: id === result.falseInfoId ? result.wrong : result.evil,
    incorrect: id === result.falseInfoId,
  }));
}
