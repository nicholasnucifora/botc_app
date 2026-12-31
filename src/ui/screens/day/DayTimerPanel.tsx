import { DiscussionDial, MinuteControls } from '../../components/DayTable';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { NominationClock } from '../../components/NominationClock';
import { useEffect, useRef, useState } from 'react';
import { timeUpAlert, veteransAlert, warningAlert } from '../../../app/alerts';
import {
  backToDiscussion,
  extend,
  openingRemaining,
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
  /** Move just the controls into the circle without remounting the running timer. */
  dial?: HTMLDivElement | null | undefined;
  target?: ReactNode;
  revealed?: boolean;
  gameId: string;
  day: number;
  /** Sequence number of the dawn that began this day (a re-done dawn starts a fresh timer). */
  dawnSeq: number;
  alive: number;
  silenceMs: number;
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
export function DayTimerPanel({
  dial,
  target,
  revealed,
  gameId,
  day,
  dawnSeq,
  alive,
  silenceMs,
  nominationsOpen,
  onProceed,
}: Props) {
  const settings = useSettings((s) => s.timer);
  const stored = useDayTimer((s) => s.timer);
  const save = useDayTimer((s) => s.set);
  const [now, setNow] = useState(() => Date.now());
  /** Tapping the clock flips the +1/+2 buttons to take time off (rarely needed, so tucked away). */
  const [minus, setMinus] = useState(false);
  const current = stored && stored.gameId === gameId && stored.dawnSeq === dawnSeq ? stored : null;

  const nominations = nominationsMs(settings, alive);

  // No ticks while nominations are untimed. Refresh the clock as soon as the
  // discussion returns so its first frame doesn't repeat the opening cue.
  useEffect(
    () =>
      useDayTimer.subscribe((next, previous) => {
        if (next.timer?.stage !== previous.timer?.stage) setNow(Date.now());
      }),
    [],
  );

  // A new day: start the discussion timer straight away. If the day has already moved on (back
  // from another game, say), start where it's got to.
  useEffect(() => {
    const discussion = discussionMs(settings, alive, day);
    if (current) {
      // A discussion started on an older build only saved its end time.
      if (current.stage === 'discussion' && current.durationMs === undefined) {
        save({ ...current, durationMs: discussion });
      }
      return;
    }
    const at = Date.now();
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

  const quiet = current && openingRemaining(current, silenceMs, now);
  const wasQuiet = useRef(false);
  // Alerts, based on wall-clock time so they still fire after the phone was asleep.
  useEffect(() => {
    const invited = wasQuiet.current && quiet === 0;
    wasQuiet.current = !!quiet;
    if (!current || current.stage === 'over' || current.pausedRemaining !== null) return;
    const left = remaining(current, now);
    if (left <= 0 && !current.alarmed) {
      timeUpAlert(settings);
      save({ ...current, alarmed: true, warned: true });
    } else if (left > 0) {
      const warn = left <= MIN && settings.warnOneMinute && !current.warned;
      if (invited) veteransAlert(settings);
      else if (warn) warningAlert(settings);
      if (warn) save({ ...current, warned: true });
    }
  }, [current, now, quiet, settings, save]);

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

  const label = current.stage === 'discussion' ? 'Discussion timer' : 'Nominations timer';
  const over = left <= 0;
  const paused = current.pausedRemaining !== null;
  // A very short discussion can run out before the two minutes do. Keep its deadline visible.
  const split = quiet !== null && quiet > 0 && left >= quiet;

  if (dial !== undefined) {
    const adjust = (seconds: number) => update(extend(current, seconds * 1000, Date.now()));
    const toggle = () => update(paused ? resume(current, Date.now()) : pause(current, Date.now()));
    const finished = current.stage === 'over';
    return (
      <>
        {dial &&
          createPortal(
            nominationsOpen ? (
              <div className="dial nomination-dial">
                {finished ? (
                  <button
                    className="chip"
                    onClick={() =>
                      update(startStage(current, 'nominations', nominations ?? 3 * MIN, Date.now()))
                    }
                  >
                    Start timer
                  </button>
                ) : (
                  <NominationClock left={left} running={running} adjust={adjust} pause={toggle} />
                )}
                {target}
              </div>
            ) : (
              <DiscussionDial
                running={!paused}
                toggle={toggle}
                time={formatClock(split ? quiet : left)}
                low={left <= MIN}
                waiting={!!quiet}
                cue={
                  quiet === null
                    ? ''
                    : quiet === 0
                      ? 'Everyone may speak'
                      : split
                        ? 'Veterans listen'
                        : 'Veterans listen for ' + formatClock(quiet)
                }
                extra={
                  split &&
                  left > quiet && (
                    <span className="after-silence">Then {formatClock(left - quiet)} for all</span>
                  )
                }
                caption={(over ? 'Time’s up · ' : '') + (paused ? 'Tap to resume' : 'Tap to pause')}
              />
            ),
            dial,
          )}
        {!nominationsOpen && !revealed && <MinuteControls adjust={adjust} />}
        {nominationsOpen && !finished && (
          <button className="link-button end-nomination-timer" onClick={next}>
            End timer
          </button>
        )}
      </>
    );
  }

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
      {quiet !== null && (
        <strong className={`timer-veterans${quiet === 0 ? ' ready' : ''}`}>
          {quiet === 0
            ? 'Veterans can talk now'
            : split
              ? 'Veterans stay silent'
              : `Veterans stay silent for ${formatClock(quiet)}`}
        </strong>
      )}
      <button
        className="timer-clock"
        onClick={() => setMinus((m) => !m)}
        aria-label={minus ? 'Add time instead' : 'Take time off instead'}
      >
        {over ? `Time's up ${formatClock(left)}` : formatClock(split ? quiet : left)}
      </button>
      {split && left > quiet && (
        <div className="muted" style={{ textAlign: 'center' }}>
          Then <strong>{formatClock(left - quiet)}</strong> for everyone
        </div>
      )}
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
