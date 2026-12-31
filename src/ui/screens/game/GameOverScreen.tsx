import { DesignSwitch } from '../../components/DesignSwitch';
import { useLayoutEffect } from 'react';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { GameClock } from '../../components/GameClock';
import { GrimoireView } from '../../components/GrimoireView';
import { useGame } from '../../useGame';
import { MvpAward } from './MvpAward';

/** The game is over: who won, and the final grimoire to show everyone. */
export function GameOverScreen() {
  const { state, dispatch } = useGame();
  const undo = useGameStore((s) => s.undo);
  const canUndo = useCanUndo();
  const reset = useNavigation((s) => s.reset);
  const navigate = useNavigation((s) => s.navigate);
  const result = state.result!;
  // An execution can be confirmed at the very bottom of the day screen.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [state.id]);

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
        <DesignSwitch />
      </header>
      <section className={`card win-card ${result.winner}`} style={{ textAlign: 'center' }}>
        <h2 className="game-over">{result.winner === 'good' ? 'Good wins!' : 'Evil wins!'}</h2>
        <span>{result.reason}</span>
        <GameClock />
      </section>
      <MvpAward state={state} onChoose={dispatch} />
      <div className="row">
        <button className="grow" onClick={() => reset({ name: 'home' })}>
          Done: home
        </button>
        <button
          className="grow primary"
          onClick={() => navigate({ name: 'recap', gameId: state.id })}
        >
          Review game
        </button>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: '0.85rem', textAlign: 'center' }}>
        You can review the game and decide on MVP later in Previous games.
      </p>
      <GrimoireView state={state} />
    </main>
  );
}
