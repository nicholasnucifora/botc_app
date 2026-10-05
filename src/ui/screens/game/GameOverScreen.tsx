import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { GrimoireView } from '../../components/GrimoireView';
import { useGame } from '../../useGame';

/** The game is over: who won, and the final grimoire to show everyone. */
export function GameOverScreen() {
  const { state } = useGame();
  const undo = useGameStore((s) => s.undo);
  const canUndo = useCanUndo();
  const reset = useNavigation((s) => s.reset);
  const result = state.result!;

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={() => reset({ name: 'home' })} aria-label="Home">
          ‹
        </button>
        <h1 className="grow">Game over</h1>
        <button onClick={undo} disabled={!canUndo} style={{ opacity: canUndo ? 1 : 0.4 }}>
          Undo
        </button>
      </header>
      <section className={`card win-card ${result.winner}`} style={{ textAlign: 'center' }}>
        <h2 className="game-over">{result.winner === 'good' ? 'Good wins!' : 'Evil wins!'}</h2>
        <span>{result.reason}</span>
      </section>
      <GrimoireView state={state} />
      <button className="primary" onClick={() => reset({ name: 'home' })}>
        Home
      </button>
    </main>
  );
}
