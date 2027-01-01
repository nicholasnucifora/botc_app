import { formatClock } from '../../app/timing';
import { Icon } from './LineIcon';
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
  const time = formatClock(left);
  return (
    <>
      <button
        className="round-time"
        data-running={running || undefined}
        aria-label={running ? 'Pause nominations' : 'Start nominations'}
        aria-description={time}
        onClick={pause}
      >
        <span className="nomination-label">Nominations</span>
        <span
          className="round-digits"
          data-expired={left <= 0 || undefined}
          data-long={time.length > 6 || undefined}
        >
          {time}
        </span>
        <small>{running ? 'Tap to pause' : 'Tap to resume'}</small>
      </button>
      <div className="nomination-adjust">
        <button
          aria-label="Remove 30 seconds from nominations"
          disabled={left <= 30000}
          onClick={() => adjust(-30)}
        >
          −30s
        </button>
        <button aria-label="Add 30 seconds to nominations" onClick={() => adjust(30)}>
          +30s
        </button>
      </div>
    </>
  );
}

// The two speeches are independent of the overall nominations countdown.
export function TimedNomination({
  stage,
  left,
  advance,
  close,
  extend,
}: {
  stage: '' | 'Accusation' | 'Defence';
  left: number;
  advance: () => void;
  close: () => void;
  extend: () => void;
}) {
  if (!stage)
    return (
      <button className="speech-start" onClick={advance}>
        Timed nomination
      </button>
    );
  return (
    <section className="timed-speech" aria-label="Timed nomination">
      <div className="speech-heading">
        <div className="speech-reading">
          <strong>{stage}</strong>
          <span className="speech-digits" role="timer" data-expired={left <= 0 || undefined}>
            {formatClock(left)}
          </span>
        </div>
        <button className="speech-close" aria-label="Close timed nomination" onClick={close}>
          <Icon name="close" size={22} />
        </button>
      </div>
      <div className="speech-actions">
        <button onClick={extend}>+30 sec</button>
        <button onClick={advance}>{stage === 'Accusation' ? 'Defence' : 'Done'}</button>
      </div>
    </section>
  );
}
