import { useEffect, useRef, useState } from 'react';
import { timeUpAlert, warningAlert } from '../../../app/alerts';
import {
  backToDiscussion,
  extend,
  pause,
  remaining,
  resume,
  startStage,
  toNominations,
  useDayTimer,
  type DayTimer,
} from '../../../app/dayTimer';
import { useSettings } from '../../../app/settings';
import { discussionMs, formatClock, nominationsMs } from '../../../app/timing';
import { useWakeLock } from '../../hooks/useWakeLock';

interface Props {
  gameId: string;
  day: number;
  /** Sequence number of the dawn that began this day (a re-done dawn starts a fresh timer). */
  dawnSeq: number;
  alive: number;
  /** The day has moved on to nominations. */
  nominationsOpen: boolean;
  /** Move the day on to nominations. */
  onProceed: () => void;
}

const MIN = 60_000;

/**
 * The day's countdown. Starts by itself when the night ends: discussion, then nominations. It
 * follows the day: moving on to nominations, going back, or undoing either moves it too.
 * Beeps and vibrates a minute before and when time's up. The Storyteller can add time, pause,
 * or move on early.
 */
export function DayTimerPanel({ gameId, day, dawnSeq, alive, nominationsOpen, onProceed }: Props) {
  const settings = useSettings((s) => s.timer);
  const stored = useDayTimer((s) => s.timer);
  const save = useDayTimer((s) => s.set);
  const [now, setNow] = useState(() => Date.now());
  /** Tapping the clock flips the +1/+2 buttons to take time off (rarely needed, so tucked away). */
  const [minus, setMinus] = useState(false);
  const current = stored && stored.gameId === gameId && stored.dawnSeq === dawnSeq ? stored : null;

  const nominations = nominationsMs(settings, alive);

  // A new day: start the discussion timer straight away. If the day has already moved on (back
  // from another game, say), start where it's got to.
  useEffect(() => {
    if (current) return;
    const at = Date.now();
    const discussion = discussionMs(settings, alive, day);
    const fresh = startStage({ gameId, dawnSeq }, 'discussion', discussion, at);
    save(nominationsOpen ? toNominations(fresh, nominations, at) : fresh);
  }, [current, gameId, dawnSeq, nominationsOpen, nominations, settings, alive, day, save]);

  const wasOpen = useRef(nominationsOpen);
  useEffect(() => {
    if (wasOpen.current === nominationsOpen) return;
    wasOpen.current = nominationsOpen;
    if (!current) return;
    if (nominationsOpen) {
      if (current.stage === 'discussion') save(toNominations(current, nominations, Date.now()));
    } else if (current.stage !== 'discussion') {
      save(backToDiscussion(current, discussionMs(settings, alive, day), Date.now()));
    }
  }, [nominationsOpen, current, nominations, settings, alive, day, save]);

  const running = !!current && current.stage !== 'over' && current.pausedRemaining === null;
  useWakeLock(running);

  useEffect(() => {
    if (!running) return;
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(tick);
  }, [running]);

  // Alerts, based on wall-clock time so they still fire after the phone was asleep.
  useEffect(() => {
    if (!current || current.stage === 'over' || current.pausedRemaining !== null) return;
    const left = remaining(current, now);
    if (left <= 0 && !current.alarmed) {
      timeUpAlert(settings);
      save({ ...current, alarmed: true, warned: true });
    } else if (left <= MIN && left > 0 && settings.warnOneMinute && !current.warned) {
      warningAlert(settings);
      save({ ...current, warned: true });
    }
  }, [current, now, settings, save]);

  if (!current) return null;
  const left = remaining(current, now);
  const update = (next: DayTimer) => {
    setNow(Date.now());
    save(next);
  };
  const next = () => {
    if (current.stage === 'discussion') onProceed();
    else update(startStage(current, 'over', 0, Date.now()));
  };

  if (current.stage === 'over') {
    return (
      <section className="card timer-card">
        <div className="row">
          <span className="grow muted">Day {day} timer finished.</span>
          <button
            className="chip"
            onClick={() =>
              update(startStage(current, 'nominations', nominations ?? 3 * MIN, Date.now()))
            }
          >
            Restart nominations
          </button>
        </div>
      </section>
    );
  }

  const label = current.stage === 'discussion' ? 'Discussion timer' : 'Nominations timer';
  const over = left <= 0;
  const paused = current.pausedRemaining !== null;

  return (
    <section className={`card timer-card${over ? ' over' : ''}`} aria-live="polite">
      <div className="row">
        <span className="grow muted timer-label">
          {label}
          {paused && ' · paused'}
        </span>
        {/* The minute buttons add time, or take it off. */}
        <button className="chip" aria-pressed={minus} onClick={() => setMinus((m) => !m)}>
          {minus ? 'Add time' : 'Take time off'}
        </button>
        <button
          className="chip"
          onClick={() => update(paused ? resume(current, Date.now()) : pause(current, Date.now()))}
        >
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>
      <button
        className="timer-clock"
        onClick={() => setMinus((m) => !m)}
        aria-label={minus ? 'Add time instead' : 'Take time off instead'}
      >
        {over ? `Time's up ${formatClock(left)}` : formatClock(left)}
      </button>
      <div className="row">
        <button
          className="grow"
          style={{ whiteSpace: 'nowrap', padding: '0 6px' }}
          onClick={() => update(extend(current, minus ? -MIN : MIN, Date.now()))}
        >
          {minus ? '−1 min' : '+1 min'}
        </button>
        <button
          className="grow"
          style={{ whiteSpace: 'nowrap', padding: '0 6px' }}
          onClick={() => update(extend(current, (minus ? -2 : 2) * MIN, Date.now()))}
        >
          {minus ? '−2 min' : '+2 min'}
        </button>
        {/* Wider, so the longer label fits on a phone. */}
        <button
          className="grow primary"
          style={{ flex: 1.6, whiteSpace: 'nowrap', padding: '0 8px' }}
          onClick={next}
        >
          {current.stage === 'discussion' ? 'Nominations' : 'End timer'}
        </button>
      </div>
    </section>
  );
}
