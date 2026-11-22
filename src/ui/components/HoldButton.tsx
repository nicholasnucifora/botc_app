import { useEffect, useRef, useState, type PointerEvent } from 'react';

interface Props {
  label: string;
  onComplete: () => void;
  /** How long to hold, in milliseconds. */
  duration?: number;
  /** Extra class, e.g. "big" for the main action on a screen. */
  className?: string;
}

/**
 * Must be pressed and held to trigger, so a stray tap by a player can't get back to the
 * Storyteller's screens. Completion uses a timer (not animation frames) so it still fires if
 * the browser throttles drawing. On a computer, where holding a button isn't something people
 * expect, it says "Press and hold", and a click that's too short says to keep holding.
 */
export function HoldButton({ label, onComplete, duration = 1200, className }: Props) {
  const [holding, setHolding] = useState(false);
  /** Let go too soon with a mouse: say to keep holding. */
  const [tooShort, setTooShort] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const stop = () => {
    window.clearTimeout(timer.current);
    setHolding(false);
  };
  const release = (e: PointerEvent) => {
    if (holding && e.pointerType === 'mouse') setTooShort(true);
    stop();
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const start = (e: PointerEvent) => {
    e.preventDefault();
    setTooShort(false);
    setHolding(true);
    timer.current = window.setTimeout(() => {
      setHolding(false);
      onComplete();
    }, duration);
  };

  // Touchscreens keep a finger "on" the button wherever it slides, so check: sliding off cancels.
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect();
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) stop();
  };

  return (
    <button
      type="button"
      className={`hold-button${className ? ` ${className}` : ''}`}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={release}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={`${label} (press and hold)`}
    >
      <span
        className="hold-fill"
        style={{
          transform: `scaleX(${holding ? 1 : 0})`,
          transition: holding ? `transform ${duration}ms linear` : 'none',
        }}
      />
      <span className="hold-label">{label}</span>
      <span className={`hold-hint${tooShort ? ' too-short' : ''}`} aria-hidden="true">
        {tooShort ? 'Keep holding it down' : 'Press and hold'}
      </span>
    </button>
  );
}
