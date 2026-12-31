import { formatClock } from '../../app/timing';
import './nominationClock.css';

export function NominationClock({
  left,
  running,
  adjust,
  pause,
}: {
  left: number;
  running: boolean;
  adjust: (seconds: number) => void;
  pause: () => void;
}) {
  return (
    <>
      <div className="nomination-adjust">
        <button
          aria-label="Remove 30 seconds from nominations"
          disabled={left <= 30000}
          onClick={() => adjust(-30)}
        >
          −30s
        </button>
        <span>Nominations</span>
        <button aria-label="Add 30 seconds to nominations" onClick={() => adjust(30)}>
          +30s
        </button>
      </div>
      <button
        className="round-time"
        aria-label={running ? 'Pause nominations' : 'Start nominations'}
        aria-description={formatClock(left)}
        onClick={pause}
      >
        {formatClock(left)} <small aria-hidden="true">{running ? 'Ⅱ' : '▶'}</small>
      </button>
    </>
  );
}
