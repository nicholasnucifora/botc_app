import { useEffect, useState } from 'react';
import { useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { DayScreen } from '../day/DayScreen';
import { NightRunner } from '../night/NightRunner';
import { GameOverScreen } from './GameOverScreen';

/** A game in progress: loads it (e.g. after a reload) and shows the night, the day, or the result. */
export function GameScreen({ gameId }: { gameId: string }) {
  const loadedId = useGameStore((s) => s.state?.id);
  const phase = useGameStore((s) => s.state?.phase);
  const ended = useGameStore((s) => Boolean(s.state?.result));
  const open = useGameStore((s) => s.open);
  const { reset, replace } = useNavigation();
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (loadedId === gameId) return;
    let cancelled = false;
    void open(gameId).then((found) => {
      if (!cancelled && !found) setMissing(true);
    });
    return () => {
      cancelled = true;
    };
  }, [gameId, loadedId, open]);

  // Undoing the start of night 1 goes back to setup.
  useEffect(() => {
    if (loadedId === gameId && phase?.kind === 'setup') {
      replace({ name: 'setup', gameId, step: 'review' });
    }
  }, [loadedId, gameId, phase, replace]);

  if (missing) {
    return (
      <main className="screen">
        <p className="card">This game isn't on this device any more.</p>
        <button onClick={() => reset({ name: 'home' })}>Home</button>
      </main>
    );
  }
  if (loadedId !== gameId || !phase || phase.kind === 'setup') {
    return (
      <main className="screen">
        <p className="muted">Loading…</p>
      </main>
    );
  }
  if (ended) return <GameOverScreen />;
  if (phase.kind === 'night') return <NightRunner gameId={gameId} night={phase.night} />;
  return <DayScreen day={phase.day} />;
}
