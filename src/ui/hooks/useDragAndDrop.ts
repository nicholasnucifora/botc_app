import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { swallowReleaseClick } from '../releaseClick';

/** How far a finger goes before it's dragging, not tapping. */
const DRAG_THRESHOLD = 10;
/** Where a swipe could be scrolling, holding still this long picks the thing up, in milliseconds. */
const PICK_UP = 250;
/** How much further along than across a swipe has to go to be scrolling: within 30° or so. */
const ALONG = 1.7;
/** This close to the edge of what's on screen, dragging scrolls the page. */
const EDGE = 70;

/** Something being dragged: where it's got to, and what it would land on. */
export interface Drag<S, T> {
  source: S;
  x: number;
  y: number;
  over: T | null;
}

interface Press<S, T> extends Drag<S, T> {
  startX: number;
  startY: number;
  /** Which way a swipe from here scrolls, as its `touch-action` says. */
  scrolls: 'across' | 'down' | null;
  /** It's gone too far to be a tap. */
  moved: boolean;
  /** It's been picked up. */
  active: boolean;
  /** It's been away from the edges, so coming back to one scrolls. */
  clear: boolean;
}

/**
 * Dragging things onto other things, with a finger or a mouse. A press that doesn't go anywhere is
 * a tap. Letting go over nothing does nothing, and so does the phone taking over to scroll.
 *
 * Things in something that scrolls can say which way with `touch-action` (`pan-x` or `pan-y`).
 * Swiping that way scrolls it. Any other way drags them, and so does holding them for a moment
 * first, whichever way they then go.
 */
export function useDragAndDrop<S, T>({
  targetAt,
  onDrop,
  scrollWithin,
}: {
  /** What's at this point on the screen, if things can be dropped on it. */
  targetAt: (x: number, y: number) => T | null;
  onDrop: (source: S, target: T) => void;
  /** For a page that might not all fit: dragging to these edges (from the top) scrolls it. */
  scrollWithin?: () => { top: number; bottom: number };
}) {
  const [press, setPress] = useState<Press<S, T> | null>(null);
  const pressRef = useRef<Press<S, T> | null>(null);
  const pickUp = useRef<number | undefined>(undefined);
  const update = (next: Press<S, T> | null) => {
    pressRef.current = next;
    setPress(next);
  };
  const end = () => {
    window.clearTimeout(pickUp.current);
    update(null);
  };
  useEffect(() => () => window.clearTimeout(pickUp.current), []);

  const scrollAtEdges = useEffectEvent(() => {
    const p = pressRef.current;
    if (!p || !scrollWithin) return;
    const { top, bottom } = scrollWithin();
    const [above, below] = [top + EDGE - p.y, p.y - (bottom - EDGE)];
    const clear = p.clear || (above <= 0 && below <= 0);
    const by = !clear ? 0 : above > 0 ? -above / 8 : p.y < bottom && below > 0 ? below / 8 : 0;
    if (by !== 0) window.scrollBy(0, by);
    // The page moved under the finger, so it might be over something else now.
    const over = by === 0 ? p.over : targetAt(p.x, p.y);
    if (over !== p.over || clear !== p.clear) update({ ...p, over, clear });
  });
  const canScroll = scrollWithin !== undefined;
  const scrolls = canScroll && press?.active === true;
  useEffect(() => {
    if (!scrolls) return;
    let frame = requestAnimationFrame(function step() {
      scrollAtEdges();
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [scrolls]);

  // Once something's picked up, the finger moves it and nothing else: the phone doesn't start
  // scrolling instead. (React's own touch handlers are passive, so they can't tell it that. And it
  // has to be there before the finger is.)
  useEffect(() => {
    if (!canScroll) return;
    const keepTheTouch = (e: TouchEvent) => {
      if (pressRef.current?.active && e.cancelable) e.preventDefault();
    };
    document.addEventListener('touchmove', keepTheTouch, { passive: false });
    return () => document.removeEventListener('touchmove', keepTheTouch);
  }, [canScroll]);

  /** What to spread on each thing that can be dragged. */
  const handlers = (source: S, onTap?: () => void) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      try {
        // Keeps move/up events coming to this element while the finger travels over others.
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // No capture available: dragging still works while the pointer stays over the page.
      }
      const pan = e.pointerType === 'mouse' ? '' : getComputedStyle(e.currentTarget).touchAction;
      const scrolls = pan === 'pan-x' ? 'across' : pan === 'pan-y' ? 'down' : null;
      update({
        source,
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        over: null,
        scrolls,
        moved: false,
        active: false,
        clear: false,
      });
      window.clearTimeout(pickUp.current);
      if (!scrolls) return;
      pickUp.current = window.setTimeout(() => {
        const p = pressRef.current;
        if (p && !p.active) update({ ...p, active: true, over: targetAt(p.x, p.y) });
      }, PICK_UP);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = pressRef.current;
      if (!p) return;
      const [across, down] = [Math.abs(e.clientX - p.startX), Math.abs(e.clientY - p.startY)];
      const moved = p.moved || Math.hypot(across, down) > DRAG_THRESHOLD;
      if (!p.active) {
        if (!moved) return;
        window.clearTimeout(pickUp.current);
        // Swiping the way this scrolls: the phone's about to do that.
        if (p.scrolls === 'across' && across > down * ALONG) return;
        if (p.scrolls === 'down' && down > across * ALONG) return;
      }
      update({
        ...p,
        moved,
        active: true,
        x: e.clientX,
        y: e.clientY,
        over: targetAt(e.clientX, e.clientY),
      });
    },
    onPointerUp: () => {
      const p = pressRef.current;
      end();
      if (!p) return;
      // What's under the finger can be something else by the time its click comes.
      swallowReleaseClick({ released: true });
      if (!p.moved) onTap?.();
      else if (p.active && p.over !== null) onDrop(p.source, p.over);
    },
    onPointerCancel: end,
    // Pressing for a moment before dragging doesn't bring up the phone's menu for a picture.
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    // Keyboard activation (pointer taps are handled on pointer-up above).
    onClick: (e: { detail: number }) => {
      if (e.detail === 0) onTap?.();
    },
  });

  const drag: Drag<S, T> | null = press?.active ? press : null;
  return { drag, handlers };
}
