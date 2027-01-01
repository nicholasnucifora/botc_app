import type { GameState } from '../../model/state';
import type { PlayerId } from '../../model/types';
import { applyEvent } from '../../reducer';
import type { Answers, Proposal } from '../../resolution/decisions';
import { killPlayer } from '../../resolution/kill';
import { detectWin } from '../../resolution/wins';
import { seatedPlayers } from '../../selectors/players';
import { abilityOf, impairment } from '../../selectors/status';

/** Available between visits, including the first night and after the sheet reminder. */
export function nightTinkers(state: GameState) {
  if (state.phase.kind !== 'night' || state.result) return [];
  return seatedPlayers(state).filter((p) => p.alive && abilityOf(state, p) === 'tinker');
}

export function proposeTinkerDeath(
  state: GameState,
  id: PlayerId,
  answers: Answers,
  newId: () => string,
): Proposal {
  const player = nightTinkers(state).find((p) => p.id === id);
  const empty = { events: [], lines: [], decisions: [], win: null };
  if (!player) return { ...empty, blocked: 'There is no living Tinker at this seat.' };
  const why = impairment(state, id);
  if (why)
    return { ...empty, blocked: `${player.name} cannot die by the Tinker ability because ${why}.` };
  const { events, lines, decisions } = killPlayer(state, id, 'other', answers, newId);
  return { events, lines, decisions, win: detectWin(events.reduce(applyEvent, state)) };
}
