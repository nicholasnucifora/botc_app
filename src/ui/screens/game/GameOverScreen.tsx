import { useState } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import { useGameStorytellerName } from '../../../app/storyteller';
import { participants } from '../../../engine/selectors/players';
import { Avatar } from '../../components/Avatar';
import { SeatCircle } from '../../components/SeatCircle';
import { Sheet } from '../../components/Sheet';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { GameClock } from '../../components/GameClock';
import { GrimoireView } from '../../components/GrimoireView';
import { useGame } from '../../useGame';

/** The game is over: who won, and the final grimoire to show everyone. */
export function GameOverScreen() {
  const { state } = useGame();
  const undo = useGameStore((s) => s.undo);
  const canUndo = useCanUndo();
  const reset = useNavigation((s) => s.reset);
  const navigate = useNavigation((s) => s.navigate);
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
        <GameClock />
      </section>
      <MvpAward />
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
        The game is saved either way: review it any time from Previous games on the home screen.
      </p>
      <GrimoireView state={state} />
    </main>
  );
}

/** Include Travellers who left early. Their names still belong to this game. */
function MvpAward() {
  const { state, dispatch } = useGame();
  const [picking, setPicking] = useState(false);
  const players = participants(state);
  const photos = usePlayerPhotos(players);
  const storytellerName = useGameStorytellerName(state);
  const winner = state.mvpId ? state.players[state.mvpId] : null;
  const award = (playerId: string | null) => {
    if (state.mvpId !== playerId) dispatch({ type: 'MvpSet', playerId });
    setPicking(false);
  };
  if (!players.length) return null;
  return (
    <>
      <button className="award-button" onClick={() => setPicking(true)}>
        <span className="award-star" aria-hidden="true">
          ★
        </span>
        {winner ? (
          <>
            <strong>MVP</strong>
            <Avatar
              name={winner.name}
              size={30}
              {...(photos[winner.id] && { photo: photos[winner.id] })}
            />
            <span className="rank-name">{winner.name}</span>
            <span className="muted">Change</span>
          </>
        ) : (
          <>
            <strong>Award MVP</strong>
            <span aria-hidden="true">›</span>
          </>
        )}
      </button>
      {picking && (
        <Sheet label="Choose MVP" tall onClose={() => setPicking(false)}>
          <div className="mvp-picker">
            <h2>Who was MVP?</h2>
            <SeatCircle
              seats={players.map((p, i) => ({
                key: p.id,
                name: p.name,
                seatNumber: i + 1,
                ...(photos[p.id] && { photo: photos[p.id] }),
                highlight: p.id === state.mvpId,
              }))}
              storytellerSlot={state.storytellerSlot}
              storytellerName={storytellerName}
              onSeatTap={(i) => award(players[i]!.id)}
            />
            {winner && (
              <button className="link-button" onClick={() => award(null)}>
                Remove MVP award
              </button>
            )}
            <button onClick={() => setPicking(false)}>Cancel</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
