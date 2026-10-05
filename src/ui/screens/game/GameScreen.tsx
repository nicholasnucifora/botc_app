import { useEffect, useState } from 'react';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { GrimoireView } from '../../components/GrimoireView';
import { useGame } from '../../useGame';
import { DayNotesCard } from '../day/DayNotesCard';
import { DayTimerPanel } from '../day/DayTimerPanel';
import { SpeechTimerPanel } from '../day/SpeechTimerPanel';
import { NightRunner } from '../night/NightRunner';

/** A game in progress: loads it (e.g. after a reload) and shows the night or the day. */
export function GameScreen({ gameId }: { gameId: string }) {
  const loadedId = useGameStore((s) => s.state?.id);
  const phase = useGameStore((s) => s.state?.phase);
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
  if (phase.kind === 'night') return <NightRunner gameId={gameId} night={phase.night} />;
  return <DayPlaceholder day={phase.day} />;
}

/** Days arrive in Phase 3. For now: the grimoire and a way back into the night. */
function DayPlaceholder({ day }: { day: number }) {
  const { state } = useGame();
  const events = useGameStore((s) => s.game?.events);
  const dawnSeq =
    events?.findLast((e) => e.event.type === 'DawnReached' && e.event.night === day)?.seq ?? 0;
  const alive = Object.values(state.players).filter((p) => p.alive).length;
  const undo = useGameStore((s) => s.undo);
  const canUndo = useCanUndo();
  const reset = useNavigation((s) => s.reset);
  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={() => reset({ name: 'home' })} aria-label="Home">
          ‹
        </button>
        <h1 className="grow">Day {day}</h1>
        <button onClick={undo} disabled={!canUndo} style={{ opacity: canUndo ? 1 : 0.4 }}>
          Undo
        </button>
      </header>
      <DayTimerPanel gameId={state.id} day={day} dawnSeq={dawnSeq} alive={alive} />
      <SpeechTimerPanel />
      <DayNotesCard state={state} />
      <p className="card" style={{ margin: 0 }}>
        Night {day} is done. Running the day (executions, deaths, Slayer, Virgin) and night{' '}
        {day + 1} is the next thing being built.
      </p>
      <GrimoireView state={state} bluffs="toggle" />
    </main>
  );
}
