import { useRef, type MouseEvent, type PointerEvent } from 'react';

/**
 * Tap does one thing, press-and-hold another. Moving the finger (e.g. to scroll) cancels the
 * hold. Android's own long-press menu is suppressed.
 */
export function useLongPress(onTap: () => void, onLongPress: () => void, ms = 500) {
  const timer = useRef<number | undefined>(undefined);
  const fired = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const cancel = () => window.clearTimeout(timer.current);

  return {
    onPointerDown: (e: PointerEvent) => {
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        fired.current = true;
        onLongPress();
      }, ms);
    },
    onPointerMove: (e: PointerEvent) => {
      if (
        start.current &&
        Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10
      ) {
        cancel();
      }
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onClick: () => {
      if (fired.current) {
        fired.current = false;
        return;
      }
      onTap();
    },
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  };
}
