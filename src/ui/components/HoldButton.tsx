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
 * the browser throttles drawing. The fill is drawn frame by frame, not with a CSS transition, and
 * the phone's own long press (selecting text, menus) never starts on the button: either could
 * leave it looking like nothing's happening on Android. On a computer, where holding a button
 * isn't something people expect, it says "Press and hold", and a click that's too short says to
 * keep holding.
 */
export function HoldButton({ label, onComplete, duration = 1200, className }: Props) {
  const [holding, setHolding] = useState(false);
  /** Let go too soon with a mouse: say to keep holding. */
  const [tooShort, setTooShort] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const button = useRef<HTMLButtonElement>(null);
  const fill = useRef<HTMLSpanElement>(null);

  // The phone's own long press would take the touch over. (React's touch handlers are passive,
  // so they can't stop it: this one isn't.)
  useEffect(() => {
    const el = button.current;
    if (!el) return;
    const keepTheTouch = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchstart', keepTheTouch, { passive: false });
    return () => el.removeEventListener('touchstart', keepTheTouch);
  }, []);

  // How far along the hold is.
  useEffect(() => {
    const el = fill.current;
    if (!el) return;
    if (!holding) {
      el.style.transform = 'scaleX(0)';
      return;
    }
    const started = performance.now();
    let frame = 0;
    const draw = () => {
      const done = Math.min(1, (performance.now() - started) / duration);
      el.style.transform = `scaleX(${done})`;
      if (done < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [holding, duration]);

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
      swallowTheReleaseClick();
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
      ref={button}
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
      <span ref={fill} className="hold-fill" />
      <span className="hold-label">{label}</span>
      <span className={`hold-hint${tooShort ? ' too-short' : ''}`} aria-hidden="true">
        {tooShort ? 'Keep holding it down' : 'Press and hold'}
      </span>
    </button>
  );
}

/**
 * A hold finishes while the finger is still down, and the next screen appears under it. Letting
 * go would then "click" whatever is there now (moving the night on a step too far), so the click
 * that comes with letting go is swallowed, wherever it lands.
 */
function swallowTheReleaseClick(): void {
  let afterRelease: number | undefined;
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    done();
  };
  // The click comes straight after letting go: give it a moment, then stop listening.
  const released = () => {
    afterRelease = window.setTimeout(done, 500);
  };
  const done = () => {
    window.clearTimeout(afterRelease);
    window.clearTimeout(safety);
    window.removeEventListener('click', swallow, true);
    window.removeEventListener('pointerup', released, true);
    window.removeEventListener('pointercancel', done, true);
  };
  // Never left waiting, even if the finger slides off and no click ever comes.
  const safety = window.setTimeout(done, 10_000);
  window.addEventListener('click', swallow, true);
  window.addEventListener('pointerup', released, true);
  window.addEventListener('pointercancel', done, true);
}
