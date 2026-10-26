import { useEffect, useState } from 'react';
import { formatDuration, gameDuration } from '../../app/gameLog';
import { useGameStore } from '../../app/gameStore';

/**
 * How long the open game has been going ("Game 47m"), from the first night. It stops when the
 * game ends.
 */
export function GameClock() {
  const game = useGameStore((s) => s.game);
  const [now, setNow] = useState(() => Date.now());
  const over = !!game?.events.some((e) => e.event.type === 'GameEnded');
  useEffect(() => {
    if (over) return;
    const tick = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(tick);
  }, [over]);
  const ms = game ? gameDuration(game, now) : null;
  if (ms === null) return null;
  return <span className="game-clock">Game {formatDuration(ms)}</span>;
}
