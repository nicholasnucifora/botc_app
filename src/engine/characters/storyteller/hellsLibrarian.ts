import type { GameState, LibrarianCase } from '../../model/state';
import type { GameEvent } from '../../model/events';
import { applyEvent } from '../../reducer';
import { allAnswered, type Answers, type Proposal } from '../../resolution/decisions';
import { killPlayer } from '../../resolution/kill';
import { detectWin } from '../../resolution/wins';
import { canRecordSilence } from '../../selectors/consequences';

export function dismissLibrarian({ playerId, reminderId }: LibrarianCase): GameEvent {
  return { type: 'LibrarianConsequenceSet', playerId, reminderId, reminder: null };
}

export function canLibrarianKill(state: GameState, playerId: string) {
  return canRecordSilence(state, playerId) && state.players[playerId]!.alive;
}

/** Actual death is a separate, confirmed choice. Notes alone never kill. */
export function librarianDeath(
  state: GameState,
  playerId: string,
  answers: Answers,
  newId: () => string,
  entry?: LibrarianCase,
): Proposal {
  if (
    !canLibrarianKill(state, playerId) ||
    (entry &&
      (entry.playerId !== playerId ||
        !state.librarianCases.some(
          (c) => c.reminderId === entry.reminderId && c.playerId === playerId,
        )))
  ) {
    return {
      blocked: 'Choose a living player while Hell’s Librarian is in play.',
      decisions: [],
      lines: [],
      events: [],
      win: null,
    };
  }
  const { decisions, events, lines } = killPlayer(
    state,
    playerId,
    'hellslibrarian',
    answers,
    newId,
  );
  if (!allAnswered(decisions, answers)) return { decisions, lines, events: [], win: null };
  const confirmed: GameEvent[] = [...(entry ? [dismissLibrarian(entry)] : []), ...events];
  if (
    !events.some(
      (e) => (e.type === 'PlayerDied' || e.type === 'PlayerSeemedToDie') && e.playerId === playerId,
    )
  )
    confirmed.push({ type: 'LibrarianRuling', playerId, outcome: 'survived' });
  return {
    decisions,
    lines,
    events: confirmed,
    win: detectWin(confirmed.reduce(applyEvent, state)),
  };
}
