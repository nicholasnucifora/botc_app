import { useLayoutEffect, useRef } from 'react';
type Position = { x: number; y: number };
type Move = Position & { node: HTMLElement };

// The list has already moved into its final order. Draw each seat travelling
// from its old position on a separate arc, without changing the recorded swap.
function play(root: HTMLElement, moves: Move[]) {
  // The swap itself is the feedback for the two taps. Use a flatter path and
  // shorter transition when the phone asks for less motion.
  const reduced =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reduced ? 480 : 740;
  // Let the faces cross the middle without covering the instructions.
  root
    .querySelector<HTMLElement>(':scope.pick-circle > [aria-live]')
    ?.animate?.([{ opacity: 0 }, { opacity: 0, offset: 0.78 }, { opacity: 1 }], { duration });
  for (const { node, x, y } of moves) {
    if (typeof node.animate !== 'function') continue;
    node
      .getAnimations()
      .filter((a) => a.id === 'seat-swap')
      .forEach((a) => a.cancel());
    const bend = Math.min(0.32, (reduced ? 17 : 38) / Math.hypot(x, y));
    node.animate(
      [
        { translate: x + 'px ' + y + 'px', zIndex: 4 },
        { translate: x / 2 - y * bend + 'px ' + (y / 2 + x * bend) + 'px', zIndex: 4 },
        { translate: '0px 0px', zIndex: 4 },
      ],
      { id: 'seat-swap', duration, easing: 'ease-in-out' },
    );
  }
}
export function useSwapMotion(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(new Map<string, Position>());
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !enabled) {
      last.current.clear();
      return;
    }
    const points = new Map<string, Position>();
    const moves: Move[] = [];
    root.querySelectorAll<HTMLElement>('[data-motion]').forEach((node) => {
      const key = node.dataset.motion!;
      const point = { x: node.offsetLeft, y: node.offsetTop };
      const before = last.current.get(key);
      if (before && (before.x !== point.x || before.y !== point.y))
        moves.push({ node, x: before.x - point.x, y: before.y - point.y });
      points.set(key, point);
    });
    last.current = points;
    if (moves.length !== 2 && moves.length !== 4) return;
    play(root, moves);
  });
  return ref;
}
