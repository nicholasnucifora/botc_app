import type { GameResult } from '../../../engine/model/state';
import { detectWin } from '../../../engine/resolution/wins';
import { useGame } from '../../useGame';

/**
 * Announces a win the app has spotted. The game only ends when the Storyteller confirms; until
 * then they can carry on (or undo whatever caused it).
 */
export function WinCard({ win }: { win?: GameResult | null }) {
  const { state, dispatch } = useGame();
  const detected = win === undefined ? detectWin(state) : win;
  if (!detected || state.result) return null;
  const side = detected.winner === 'good' ? 'Good' : 'Evil';
  return (
    <section className={`card win-card ${detected.winner}`}>
      <strong style={{ fontSize: '1.15rem' }}>{side} wins?</strong>
      <span>{detected.reason}</span>
      <button className="primary" onClick={() => dispatch({ type: 'GameEnded', ...detected })}>
        End the game: {side.toLowerCase()} wins
      </button>
      <span className="muted" style={{ fontSize: '0.85rem' }}>
        Something not right? Undo the last action, or carry on.
      </span>
    </section>
  );
}
