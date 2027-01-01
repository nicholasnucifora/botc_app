import { useLayoutEffect, useRef, useState } from 'react';
type Position = { x: number; y: number };
type Move = Position & { node: HTMLElement };

// The list has already moved into its final order. Draw each seat travelling
// from its old position on a separate arc, without changing the recorded swap.
function play(moves: Move[]) {
  for (const { node, x, y } of moves) {
    node
      .getAnimations()
      .filter((a) => a.id === 'seat-swap')
      .forEach((a) => a.cancel());
    const bend = Math.min(0.32, 38 / Math.hypot(x, y));
    node.animate(
      [
        { translate: x + 'px ' + y + 'px', zIndex: 4 },
        { translate: x / 2 - y * bend + 'px ' + (y / 2 + x * bend) + 'px', zIndex: 4 },
        { translate: '0px 0px', zIndex: 4 },
      ],
      { id: 'seat-swap', duration: 740, easing: 'ease-in-out' },
    );
  }
}
export function useSwapMotion(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(new Map<string, Position>());
  const replay = useRef<Move[]>([]);
  const [override, allow] = useState(false);
  const reduced =
    enabled &&
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !enabled) return;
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
    replay.current = moves;
    if (!reduced || override) play(moves);
  });
  return {
    ref,
    controls: reduced ? (
      <button
        className="swap-motion"
        aria-pressed={override}
        onClick={() => {
          if (!override) play(replay.current);
          allow(!override);
        }}
      >
        {override ? 'Turn off swap animation' : 'Animate swaps'}
      </button>
    ) : null,
  };
}
