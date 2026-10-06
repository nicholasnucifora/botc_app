import { useEffect, useState } from 'react';
import { timeUpAlert, warningAlert } from '../../../app/alerts';
import {
  extend,
  pause,
  remaining,
  resume,
  startStage,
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
}

const MIN = 60_000;

/**
 * The day's countdown. Starts by itself when the night ends: discussion, then nominations.
 * Beeps and vibrates a minute before and when time's up. The Storyteller can add time, pause,
 * or move on early.
 */
export function DayTimerPanel({ gameId, day, dawnSeq, alive }: Props) {
  const settings = useSettings((s) => s.timer);
  const stored = useDayTimer((s) => s.timer);
  const save = useDayTimer((s) => s.set);
  const [now, setNow] = useState(() => Date.now());
  const current = stored && stored.gameId === gameId && stored.dawnSeq === dawnSeq ? stored : null;

  // A new day: start the discussion timer straight away.
  useEffect(() => {
    if (!current)
      save(
        startStage(
          { gameId, dawnSeq },
          'discussion',
          discussionMs(settings, alive, day),
          Date.now(),
        ),
      );
  }, [current, gameId, dawnSeq, settings, alive, day, save]);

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
  const nominations = nominationsMs(settings, alive);
  const next = () => {
    const at = Date.now();
    if (current.stage === 'discussion' && nominations !== null) {
      update(startStage(current, 'nominations', nominations, at));
    } else {
      update(startStage(current, 'over', 0, at));
    }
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

  const label = current.stage === 'discussion' ? 'Discussion' : 'Nominations';
  const over = left <= 0;
  const paused = current.pausedRemaining !== null;

  return (
    <section className={`card timer-card${over ? ' over' : ''}`} aria-live="polite">
      <div className="row">
        <span className="grow muted">
          Day {day} · {label}
          {paused && ' · paused'}
        </span>
        <button
          className="chip"
          onClick={() => update(paused ? resume(current, Date.now()) : pause(current, Date.now()))}
        >
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>
      <div className="timer-clock">
        {over ? `Time's up ${formatClock(left)}` : formatClock(left)}
      </div>
      <div className="row">
        <button
          className="grow"
          style={{ whiteSpace: 'nowrap', padding: '0 6px' }}
          onClick={() => update(extend(current, MIN, Date.now()))}
        >
          +1 min
        </button>
        <button
          className="grow"
          style={{ whiteSpace: 'nowrap', padding: '0 6px' }}
          onClick={() => update(extend(current, 2 * MIN, Date.now()))}
        >
          +2 min
        </button>
        {/* Wider, so the longer label fits on a phone. */}
        <button
          className="grow primary"
          style={{ flex: 1.6, whiteSpace: 'nowrap', padding: '0 8px' }}
          onClick={next}
        >
          {current.stage === 'discussion' && nominations !== null ? 'Nominations' : 'End timer'}
        </button>
      </div>
    </section>
  );
}
